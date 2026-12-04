import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { handleApiError } from '@/lib/social/errors';

export const dynamic = 'force-dynamic';

export type GifResultItem = {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width: number;
  height: number;
};

type GiphyCacheEntry = {
  items: GifResultItem[];
  nextOffset: number;
  expiresAt: number;
};

const TRENDING_TTL_MS = 15 * 60 * 1000;
const SEARCH_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;
const PAGE_LIMIT = 24;

const globalStore = globalThis as typeof globalThis & {
  __wordmatesGiphyCache?: Map<string, GiphyCacheEntry>;
};

const cache = globalStore.__wordmatesGiphyCache ?? new Map<string, GiphyCacheEntry>();
if (!globalStore.__wordmatesGiphyCache) {
  globalStore.__wordmatesGiphyCache = cache;
}

function pruneCache() {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (!oldestKey) break;
    cache.delete(oldestKey);
  }
}

type GiphyImageVariant = {
  url?: string;
  webp?: string;
  width?: string;
  height?: string;
};

type GiphyRawItem = {
  id?: string;
  title?: string;
  images?: {
    fixed_width?: GiphyImageVariant;
    fixed_width_small?: GiphyImageVariant;
    downsized_medium?: GiphyImageVariant;
    original?: GiphyImageVariant;
  };
};

function parseDim(raw: string | undefined, fallback: number) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
}

function normalizeGiphyItem(raw: GiphyRawItem): GifResultItem | null {
  if (!raw?.id || !raw.images) return null;
  const main = raw.images.fixed_width ?? raw.images.downsized_medium ?? raw.images.original;
  const preview = raw.images.fixed_width_small ?? raw.images.fixed_width ?? main;
  const url = main?.webp || main?.url;
  const previewUrl = preview?.webp || preview?.url || url;
  if (!url || !previewUrl) return null;

  return {
    id: raw.id,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'GIF',
    url,
    previewUrl,
    width: parseDim(main?.width ?? preview?.width, 200),
    height: parseDim(main?.height ?? preview?.height, 200),
  };
}

export async function GET(request: NextRequest) {
  try {
    await requireRequestUser(request);

    const apiKey = process.env.GIPHY_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        configured: false,
        items: [],
        nextOffset: 0,
      });
    }

    const { searchParams } = new URL(request.url);
    const rawQuery = (searchParams.get('q') ?? '').trim().slice(0, 80);
    const offsetParam = Number(searchParams.get('offset') ?? '0');
    const offset = Number.isFinite(offsetParam) && offsetParam > 0 ? Math.min(Math.floor(offsetParam), 240) : 0;

    const normalizedQuery = rawQuery.toLowerCase();
    const cacheKey = `${normalizedQuery || '__trending__'}::${offset}`;
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json({
        configured: true,
        items: cached.items,
        nextOffset: cached.nextOffset,
      });
    }

    const endpoint = normalizedQuery
      ? 'https://api.giphy.com/v1/gifs/search'
      : 'https://api.giphy.com/v1/gifs/trending';

    const params = new URLSearchParams({
      api_key: apiKey,
      limit: String(PAGE_LIMIT),
      offset: String(offset),
      rating: 'pg-13',
      bundle: 'messaging_non_clips',
    });
    if (normalizedQuery) {
      params.set('q', normalizedQuery);
      params.set('lang', 'en');
    }

    const res = await fetch(`${endpoint}?${params.toString()}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });

    if (res.status === 429) {
      return NextResponse.json({
        configured: true,
        rateLimited: true,
        items: [],
        nextOffset: offset,
      });
    }

    if (!res.ok) {
      return NextResponse.json(
        { error: 'GIPHY search is temporarily unavailable' },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as {
      data?: GiphyRawItem[];
      pagination?: { count?: number; offset?: number; total_count?: number };
    };

    const items = (payload.data ?? [])
      .map(normalizeGiphyItem)
      .filter((item): item is GifResultItem => item !== null);

    const returnedCount = payload.pagination?.count ?? items.length;
    const totalCount = payload.pagination?.total_count ?? offset + returnedCount;
    const nextOffset = offset + returnedCount < totalCount && returnedCount > 0
      ? offset + returnedCount
      : 0;

    pruneCache();
    cache.set(cacheKey, {
      items,
      nextOffset,
      expiresAt: Date.now() + (normalizedQuery ? SEARCH_TTL_MS : TRENDING_TTL_MS),
    });

    return NextResponse.json({
      configured: true,
      items,
      nextOffset,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
