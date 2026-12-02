import { NextRequest, NextResponse } from 'next/server';

import { adminDb } from '@/lib/firebase-admin';
import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';

export const dynamic = 'force-dynamic';

/** 96 KB of base64 is ~70 KB of image; the client sends a 256px square. */
const MAX_CHARS = 96_000;

/** Set or clear your profile picture. The image is stored inline on the profile. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (user.isGuest) throw new ApiError(403, 'Make an account to add a picture', { code: 'guest_not_allowed' });
    const body = (await request.json().catch(() => ({}))) as { image?: string | null };
    const image = body.image ?? null;
    if (image !== null) {
      if (typeof image !== 'string' || !/^data:image\/(jpeg|webp|png);base64,[a-z0-9+/=]+$/i.test(image))
        throw new ApiError(400, 'Send a JPEG, WebP or PNG image');
      if (image.length > MAX_CHARS) throw new ApiError(413, 'That image is too large');
    }
    await adminDb.collection('profiles').doc(user.uid).set({ photoURL: image }, { merge: true });
    return NextResponse.json({ photoURL: image });
  } catch (error) {
    return handleApiError(error);
  }
}
