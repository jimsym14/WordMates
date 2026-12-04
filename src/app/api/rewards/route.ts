import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { handleApiError } from '@/lib/social/errors';
import { getRewardsState } from '@/lib/rewards/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    return NextResponse.json({ state: await getRewardsState(user.uid, user.email) });
  } catch (error) {
    return handleApiError(error);
  }
}
