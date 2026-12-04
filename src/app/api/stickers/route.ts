import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { MAX_USER_STICKERS } from '@/lib/social/constants';
import { ApiError, handleApiError } from '@/lib/social/errors';
import {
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
    };
    const parsed = parseStickerImagePayload(body);
    const result = await saveUserSticker(user.uid, parsed);
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
