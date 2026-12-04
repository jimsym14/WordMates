import { NextRequest, NextResponse } from 'next/server';

import { adminDb } from '@/lib/firebase-admin';
import { requireRequestUser } from '@/lib/social/auth';
import { CHATS_COLLECTION } from '@/lib/social/constants';
import { saveEphemeralSticker } from '@/lib/social/ephemeral-stickers';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { parseStickerImagePayload } from '@/lib/social/stickers';
import type { ChatRecord } from '@/lib/social/types';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    const body = (await request.json().catch(() => ({}))) as {
      chatId?: unknown;
      image?: unknown;
      width?: unknown;
      height?: unknown;
    };

    const chatId = typeof body.chatId === 'string' ? body.chatId.trim() : '';
    if (!chatId) {
      throw new ApiError(400, 'Missing chatId', { code: 'invalid_request' });
    }

    const chatSnap = await adminDb.collection(CHATS_COLLECTION).doc(chatId).get();
    if (!chatSnap.exists) {
      throw new ApiError(404, 'Chat not found', { code: 'chat_not_found' });
    }
    const chat = chatSnap.data() as ChatRecord;
    if (!chat.memberIds?.includes(user.uid)) {
      throw new ApiError(403, 'You are not a member of this chat', { code: 'not_member' });
    }
    if (chat.type !== 'temporary') {
      throw new ApiError(400, 'Temporary stickers are only for game and lobby chats', {
        code: 'temporary_chat_only',
      });
    }

    const parsed = parseStickerImagePayload(body);
    const sticker = await saveEphemeralSticker(chatId, parsed);
    return NextResponse.json({ sticker }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
