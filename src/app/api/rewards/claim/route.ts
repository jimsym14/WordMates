import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { claimDaily, claimGame, claimPlay, claimSpeed } from '@/lib/rewards/server';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) throw new ApiError(403, 'Sign up to earn rewards', { code: 'guest_not_allowed' });
    const body = (await request.json().catch(() => ({}))) as { source?: string; id?: string; solved?: number; best?: number; minutes?: number };
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) throw new ApiError(400, 'Missing id');
    if (body.source === 'game') return NextResponse.json(await claimGame(user.uid, id));
    if (body.source === 'play') return NextResponse.json(await claimPlay(user.uid, id));
    if (body.source === 'daily') return NextResponse.json(await claimDaily(user.uid, id));
    if (body.source === 'speed') return NextResponse.json(await claimSpeed(user.uid, id, Number(body.solved) || 0, Number(body.best) || 0, Number(body.minutes) || 2));
    throw new ApiError(400, 'Unknown source');
  } catch (error) {
    return handleApiError(error);
  }
}
