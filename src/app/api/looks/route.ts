import { NextRequest, NextResponse } from 'next/server';

import { adminDb } from '@/lib/firebase-admin';
import { requireRequestUser } from '@/lib/social/auth';
import { handleApiError } from '@/lib/social/errors';
import { isShownPhoto } from '@/lib/photo';

export const dynamic = 'force-dynamic';

/** What players look like to others (picture, frame, name colour, title, banner, board), for up to 30 ids. */
export async function GET(request: NextRequest) {
  try {
    await requireRequestUser(request);
    const ids = Array.from(new Set((request.nextUrl.searchParams.get('ids') ?? '').split(',').filter((s) => /^[A-Za-z0-9_-]{1,128}$/.test(s)))).slice(0, 30);
    if (!ids.length) return NextResponse.json({ looks: {} });
    const snaps = await adminDb.getAll(...ids.map((id) => adminDb.collection('profiles').doc(id)));
    const looks: Record<string, { photo: string | null; frame: string; ink: string; title: string; banner: string; paper: string }> = {};
    for (const s of snaps) {
      const c = (s.data()?.cosmetics ?? {}) as Record<string, string | undefined>;
      const photo = s.data()?.photoURL;
      looks[s.id] = { photo: isShownPhoto(photo) ? photo : null, frame: c.frame ?? 'none', ink: c.ink ?? 'plain', title: c.title ?? 'none', banner: c.banner ?? 'none', paper: c.paper ?? 'plain' };
    }
    return NextResponse.json({ looks });
  } catch (error) {
    return handleApiError(error);
  }
}
