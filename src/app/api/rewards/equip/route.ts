import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { equipItem, equipPack } from '@/lib/rewards/server';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) throw new ApiError(403, 'Sign up to collect items', { code: 'guest_not_allowed' });
    const body = (await request.json().catch(() => ({}))) as { item?: string; pack?: string };
    if (typeof body.pack === 'string' && body.pack) {
      return NextResponse.json({ state: await equipPack(user.uid, body.pack, user.email) });
    }
    if (typeof body.item !== 'string') throw new ApiError(400, 'Missing item');
    return NextResponse.json({ state: await equipItem(user.uid, body.item, user.email) });
  } catch (error) {
    return handleApiError(error);
  }
}
