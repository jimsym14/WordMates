import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { claimDaily, claimGame, claimPlay, claimSpeed, claimStandalone } from '@/lib/rewards/server';
import { isStandaloneRewardGame } from '@/lib/rewards/standalone';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) throw new ApiError(403, 'Sign up to earn rewards', { code: 'guest_not_allowed' });
    const body = (await request.json().catch(() => ({}))) as {
      source?: string;
      id?: string;
      solved?: number;
      best?: number;
      minutes?: number;
      game?: string;
      mode?: string;
      score?: number;
      rounds?: number;
    };
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) throw new ApiError(400, 'Missing id');
    if (body.source === 'game') return NextResponse.json(await claimGame(user.uid, id));
    if (body.source === 'play') return NextResponse.json(await claimPlay(user.uid, id));
    if (body.source === 'daily') return NextResponse.json(await claimDaily(user.uid, id));
    if (body.source === 'speed') return NextResponse.json(await claimSpeed(user.uid, id, Number(body.solved) || 0, Number(body.best) || 0, Number(body.minutes) || 2));
    if (body.source === 'standalone') {
      if (!isStandaloneRewardGame(body.game)) throw new ApiError(400, 'Unknown game');
      const mode = body.mode === 'daily' || body.mode === 'endless' ? body.mode : null;
      if (!mode) throw new ApiError(400, 'Unknown mode');
      return NextResponse.json(
        await claimStandalone(user.uid, {
          game: body.game,
          mode,
          runId: id,
          score: Number(body.score) || 0,
          rounds: Number(body.rounds) || 0,
          solved: Number(body.solved) || 0,
        })
      );
    }
    throw new ApiError(400, 'Unknown source');
  } catch (error) {
    return handleApiError(error);
  }
}
