import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { handleApiError } from '@/lib/social/errors';
import { listOpenImposterLobbies } from '@/lib/play/server';

export const dynamic = 'force-dynamic';

/** Open Imposter party tables for the Lobbies browser. */
export async function GET(request: NextRequest) {
  try {
    await requireRequestUser(request);
    const lobbies = await listOpenImposterLobbies();
    return NextResponse.json({ lobbies });
  } catch (error) {
    return handleApiError(error);
  }
}
