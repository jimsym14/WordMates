import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { handleApiError } from '@/lib/social/errors';
import { listOpenSpymasterLobbies } from '@/lib/play/server';

export const dynamic = 'force-dynamic';

/** Open Press Desk (5x5 Spymaster) party rooms for the Lobbies browser. */
export async function GET(request: NextRequest) {
  try {
    await requireRequestUser(request);
    const lobbies = await listOpenSpymasterLobbies();
    return NextResponse.json({ lobbies });
  } catch (error) {
    return handleApiError(error);
  }
}
