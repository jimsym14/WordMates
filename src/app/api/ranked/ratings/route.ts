import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { handleApiError } from '@/lib/social/errors';
import { getRatings } from '@/lib/rewards/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireRequestUser(request);
    const ids = (request.nextUrl.searchParams.get('ids') ?? '').split(',').filter(Boolean);
    return NextResponse.json({ ratings: await getRatings(ids) });
  } catch (error) {
    return handleApiError(error);
  }
}
