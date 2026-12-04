import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { redeemCode } from '@/lib/rewards/server';

export const dynamic = 'force-dynamic';

// Simple per-instance throttle against guessing.
const attempts = new Map<string, { n: number; at: number }>();

export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) throw new ApiError(403, 'Sign up to redeem codes', { code: 'guest_not_allowed' });
    const now = Date.now();
    const a = attempts.get(user.uid);
    const rec = a && now - a.at < 60_000 ? { n: a.n + 1, at: a.at } : { n: 1, at: now };
    attempts.set(user.uid, rec);
    if (rec.n > 8) throw new ApiError(429, 'Too many tries. Wait a minute.');
    const body = (await request.json().catch(() => ({}))) as { code?: string };
    if (typeof body.code !== 'string' || body.code.length > 40) throw new ApiError(400, 'Enter a code');
    return NextResponse.json(await redeemCode(user.uid, body.code, user.email));
  } catch (error) {
    return handleApiError(error);
  }
}
