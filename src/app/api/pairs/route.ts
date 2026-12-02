import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { handleApiError } from '@/lib/social/errors';
import { listPairs, readPair } from '@/lib/play/pairs.server';

export const dynamic = 'force-dynamic';

/** ?with=uid → that pair's record; no param → every pair the caller is in. */
export async function GET(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    const other = request.nextUrl.searchParams.get('with');
    if (other) return NextResponse.json({ pair: await readPair(user.uid, other) });
    return NextResponse.json({ pairs: await listPairs(user.uid) });
  } catch (error) {
    return handleApiError(error);
  }
}
