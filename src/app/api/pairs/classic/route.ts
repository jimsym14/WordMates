import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { recordClassicGame } from '@/lib/play/pairs.server';

export const dynamic = 'force-dynamic';

/** Called by either player when a two-player classic match ends; counts once. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    const body = (await request.json().catch(() => ({}))) as { gameId?: string };
    if (typeof body.gameId !== 'string') throw new ApiError(400, 'Missing gameId');
    return NextResponse.json(await recordClassicGame(user.uid, body.gameId));
  } catch (error) {
    return handleApiError(error);
  }
}
