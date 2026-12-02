import { NextRequest, NextResponse } from 'next/server';

import { resolveRequestUser } from '@/lib/social/auth';
import { handleApiError } from '@/lib/social/errors';
import { getLeaderboard } from '@/lib/rewards/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const user = await resolveRequestUser(request);
    const kind = request.nextUrl.searchParams.get('kind') === 'xp' ? 'xp' : 'elo';
    const limit = Number(request.nextUrl.searchParams.get('limit') ?? 50);
    return NextResponse.json(await getLeaderboard(kind, limit, user?.uid));
  } catch (error) {
    return handleApiError(error);
  }
}
