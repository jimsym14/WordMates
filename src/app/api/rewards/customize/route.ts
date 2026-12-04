import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { customizeItem } from '@/lib/rewards/server';
import type { PatternColors } from '@/lib/rewards/palettes';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) throw new ApiError(403, 'Sign up to customize items', { code: 'guest_not_allowed' });
    const body = (await request.json().catch(() => ({}))) as { item?: string; colors?: PatternColors | null };
    if (typeof body.item !== 'string') throw new ApiError(400, 'Missing item');
    return NextResponse.json({ state: await customizeItem(user.uid, body.item, body.colors ?? null, user.email) });
  } catch (error) {
    return handleApiError(error);
  }
}
