import { NextRequest, NextResponse } from 'next/server';

import { adminDb } from '@/lib/firebase-admin';
import { requireRequestUser } from '@/lib/social/auth';
import { handleApiError } from '@/lib/social/errors';
import { isShownPhoto } from '@/lib/photo';
import { normalizePatternColors, type PatternColors } from '@/lib/rewards/palettes';

export const dynamic = 'force-dynamic';

/** What players look like to others (picture, frame, name colour, title, banner, board), for up to 30 ids. */
export async function GET(request: NextRequest) {
  try {
    await requireRequestUser(request);
    const ids = Array.from(new Set((request.nextUrl.searchParams.get('ids') ?? '').split(',').filter((s) => /^[A-Za-z0-9_-]{1,128}$/.test(s)))).slice(0, 30);
    if (!ids.length) return NextResponse.json({ looks: {} });
    const snaps = await adminDb.getAll(...ids.map((id) => adminDb.collection('profiles').doc(id)));
    const looks: Record<
      string,
      {
        photo: string | null;
        frame: string;
        frameColors: PatternColors | null;
        ink: string;
        title: string;
        banner: string;
        bannerColors: PatternColors | null;
        paper: string;
      }
    > = {};
    for (const s of snaps) {
      const c = (s.data()?.cosmetics ?? {}) as Record<string, unknown>;
      const photo = s.data()?.photoURL;
      looks[s.id] = {
        photo: isShownPhoto(photo) ? photo : null,
        frame: typeof c.frame === 'string' ? c.frame : 'none',
        frameColors: normalizePatternColors(c.frameColors),
        ink: typeof c.ink === 'string' ? c.ink : 'plain',
        title: typeof c.title === 'string' ? c.title : 'none',
        banner: typeof c.banner === 'string' ? c.banner : 'none',
        bannerColors: normalizePatternColors(c.bannerColors),
        paper: typeof c.paper === 'string' ? c.paper : 'plain',
      };
    }
    return NextResponse.json({ looks });
  } catch (error) {
    return handleApiError(error);
  }
}
