import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { claimPackGift } from '@/lib/rewards/server';

export const dynamic = 'force-dynamic';

/** One-time claim endpoint when the recipient unwraps a gift parcel in chat. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) {
      throw new ApiError(403, 'Sign up to claim gifts', { code: 'guest_not_allowed' });
    }

    const body = (await request.json().catch(() => ({}))) as { giftId?: string };
    const giftId = typeof body.giftId === 'string' ? body.giftId.trim() : '';
    if (!giftId) {
      throw new ApiError(400, 'Missing giftId');
    }

    const claim = await claimPackGift(user.uid, giftId, user.email);
    return NextResponse.json(claim);
  } catch (error) {
    return handleApiError(error);
  }
}
