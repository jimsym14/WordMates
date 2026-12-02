import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { settleRanked } from '@/lib/rewards/server';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    const body = (await request.json().catch(() => ({}))) as { gameId?: string };
    if (typeof body.gameId !== 'string') throw new ApiError(400, 'Missing gameId');
    const result = await settleRanked(user.uid, body.gameId);
    return NextResponse.json({ deltas: result.deltas, after: result.after });
  } catch (error) {
    return handleApiError(error);
  }
}
