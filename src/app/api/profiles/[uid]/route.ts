import { NextRequest, NextResponse } from 'next/server';

import { adminDb } from '@/lib/firebase-admin';
import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { getFriendshipRecord } from '@/lib/social/friends';
import { getRewardsState } from '@/lib/rewards/server';
import { readPair } from '@/lib/play/pairs.server';
import { normalizePatternColors, type PatternColors } from '@/lib/rewards/palettes';

export const dynamic = 'force-dynamic';

/** Public card for a player: name, picture, frame, level, rating, and your record together. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ uid: string }> }) {
  try {
    const me = await requireRequestUser(request);
    const { uid } = await params;
    const snap = await adminDb.collection('profiles').doc(uid).get();
    if (!snap.exists) throw new ApiError(404, 'No such player');
    const p = snap.data() as {
      username?: string;
      photoURL?: string | null;
      authProvider?: string;
      cosmetics?: {
        frame?: string;
        frameColors?: PatternColors | null;
        ink?: string;
        title?: string;
        banner?: string;
        bannerColors?: PatternColors | null;
      };
      createdAt?: { toDate?: () => Date };
    };
    const [state, friendship, pair] = await Promise.all([
      getRewardsState(uid).catch(() => null),
      uid === me.uid ? null : getFriendshipRecord(me.uid, uid).catch(() => null),
      uid === me.uid ? null : readPair(me.uid, uid).catch(() => null),
    ]);
    const frame = p.cosmetics?.frame ?? state?.equipped.frame ?? 'none';
    const banner = p.cosmetics?.banner ?? state?.equipped.banner ?? 'none';
    const frameColors =
      p.cosmetics?.frameColors !== undefined
        ? normalizePatternColors(p.cosmetics.frameColors)
        : (state?.customColors?.[`frame:${frame}`] ?? null);
    const bannerColors =
      p.cosmetics?.bannerColors !== undefined
        ? normalizePatternColors(p.cosmetics.bannerColors)
        : (state?.customColors?.[`banner:${banner}`] ?? null);
    return NextResponse.json({
      uid,
      username: p.username ?? 'Player',
      photoURL: p.photoURL ?? null,
      guest: p.authProvider === 'guest',
      frame,
      frameColors,
      ink: p.cosmetics?.ink ?? state?.equipped.ink ?? 'plain',
      title: p.cosmetics?.title ?? state?.equipped.title ?? 'none',
      banner,
      bannerColors,
      achievements: state?.achievements ?? [],
      level: state?.level ?? 1,
      rating: state?.rating ? { elo: state.rating.elo, games: state.rating.games, wins: state.rating.wins } : null,
      since: p.createdAt?.toDate?.()?.toISOString?.() ?? null,
      isMe: uid === me.uid,
      isFriend: Boolean(friendship),
      pair,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
