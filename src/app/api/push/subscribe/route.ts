import { NextRequest, NextResponse } from 'next/server';

import { removePushSubscription, savePushSubscription } from '@/lib/push/server';
import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';

export const dynamic = 'force-dynamic';

const requireMember = async (request: NextRequest) => {
  const user = await requireRequestUser(request);
  if (user.isGuest) {
    throw new ApiError(403, 'Guests do not have notifications', { code: 'guest_not_allowed' });
  }
  return user;
};

export async function POST(request: NextRequest) {
  try {
    const user = await requireMember(request);
    const body = await request.json().catch(() => ({}));
    await savePushSubscription(user.uid, body.subscription);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireMember(request);
    const body = await request.json().catch(() => ({}));
    await removePushSubscription(user.uid, body.endpoint);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
