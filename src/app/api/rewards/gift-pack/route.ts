import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import {
  getFriendsForPackGift,
  getPacksForFriendGift,
  giftPackToFriend,
} from '@/lib/rewards/server';

export const dynamic = 'force-dynamic';

/**
 * Pack gifting endpoint (free for developers on every pack; real coins for regular players on coin packs).
 *  - GET ?pack=<packId>                  → friends list with ownership & price for that pack
 *  - GET ?friend=<uid>                   → giftable packs with ownership & price for that friend
 *  - POST { friendId, packId, note? }    → sends a wrapped gift parcel into the friend's chat
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) {
      throw new ApiError(403, 'Sign up to gift packs', { code: 'guest_not_allowed' });
    }

    const packId = request.nextUrl.searchParams.get('pack')?.trim();
    const friendId = request.nextUrl.searchParams.get('friend')?.trim();

    if (packId) {
      const data = await getFriendsForPackGift(user.uid, user.email, packId);
      return NextResponse.json(data);
    }
    if (friendId) {
      const data = await getPacksForFriendGift(user.uid, user.email, friendId);
      return NextResponse.json(data);
    }
    throw new ApiError(400, 'Provide a pack or friend query parameter');
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) {
      throw new ApiError(403, 'Sign up to gift packs', { code: 'guest_not_allowed' });
    }

    const body = (await request.json().catch(() => ({}))) as {
      friendId?: string;
      packId?: string;
      note?: string;
    };
    const friendId = typeof body.friendId === 'string' ? body.friendId.trim() : '';
    const packId = typeof body.packId === 'string' ? body.packId.trim() : '';
    const note = typeof body.note === 'string' ? body.note : undefined;
    if (!friendId || !packId) {
      throw new ApiError(400, 'Missing friendId or packId');
    }

    const senderName = user.username || user.displayName || null;
    const gift = await giftPackToFriend(user.uid, user.email, senderName, friendId, packId, note);
    return NextResponse.json({ gift, state: gift.senderState });
  } catch (error) {
    return handleApiError(error);
  }
}
