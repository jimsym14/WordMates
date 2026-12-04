import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { MAX_USER_STICKERS } from '@/lib/social/constants';
import { getEphemeralStickerPayload } from '@/lib/social/ephemeral-stickers';
import { ApiError, handleApiError } from '@/lib/social/errors';
import {
  getStoredStickerPayload,
  listUserStickers,
  parseStickerImagePayload,
  saveUserSticker,
} from '@/lib/social/stickers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) {
      return NextResponse.json({ stickers: [], max: MAX_USER_STICKERS, guest: true });
    }
    const stickers = await listUserStickers(user.uid);
    return NextResponse.json({ stickers, max: MAX_USER_STICKERS, guest: false });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) {
      throw new ApiError(403, 'Sign in to save stickers to your sheet', {
        code: 'guest_not_allowed',
      });
    }
    const body = (await request.json().catch(() => ({}))) as {
      image?: unknown;
      width?: unknown;
      height?: unknown;
      sourceStickerId?: unknown;
      ephemeral?: unknown;
      replaceIds?: unknown;
    };

    const replaceIds = Array.isArray(body.replaceIds)
      ? body.replaceIds.filter((id): id is string => typeof id === 'string')
      : undefined;

    let parsed;
    if (typeof body.sourceStickerId === 'string' && body.sourceStickerId.trim()) {
      const sourceId = body.sourceStickerId.trim();
      parsed = body.ephemeral
        ? await getEphemeralStickerPayload(sourceId)
        : await getStoredStickerPayload(sourceId);
      if (!parsed) {
        throw new ApiError(404, 'That sticker is no longer available', {
          code: 'sticker_not_found',
        });
      }
    } else {
      parsed = parseStickerImagePayload(body);
    }

    const result = await saveUserSticker(user.uid, parsed, replaceIds);
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
