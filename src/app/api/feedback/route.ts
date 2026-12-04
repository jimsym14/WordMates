import { FieldValue } from 'firebase-admin/firestore';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { adminDb } from '@/lib/firebase-admin';
import { feedbackSubmitSchema, type FeedbackEntry } from '@/lib/feedback';
import { isDevEmail } from '@/lib/rewards/server';
import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';

export const dynamic = 'force-dynamic';

const FEEDBACK_COLLECTION = 'feedback';

const patchSchema = z.object({
  id: z.string().min(1).max(128),
  status: z.enum(['open', 'resolved']),
});

/** Save a user feedback entry (styles visibility or general) into the feedback pool. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    const body = await request.json().catch(() => null);
    const parsed = feedbackSubmitSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, parsed.error.issues[0]?.message ?? 'Invalid feedback submission');
    }

    const data = parsed.data;
    const nowIso = new Date().toISOString();
    const docRef = adminDb.collection(FEEDBACK_COLLECTION).doc();
    const entry: FeedbackEntry = {
      id: docRef.id,
      kind: data.kind,
      status: 'open',
      createdAtIso: nowIso,
      user: {
        uid: user.uid,
        username: user.username ?? user.displayName ?? 'Player',
        email: user.email ?? null,
        isGuest: user.isGuest,
      },
      layout: {
        reported: data.reportedLayout,
        detected: data.detectedLayout,
        viewport: data.viewport ?? null,
      },
      message: data.message,
      styles: data.kind === 'styles' && data.styles ? data.styles : null,
    };

    await docRef.set({
      ...entry,
      createdAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ id: docRef.id, entry }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

/** Dev-only: list saved feedback items from the pool so you can inspect and act on them. */
export async function GET(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (!isDevEmail(user.email)) {
      throw new ApiError(403, 'Developer access required');
    }

    const statusFilter = request.nextUrl.searchParams.get('status') ?? 'all';
    const snap = await adminDb
      .collection(FEEDBACK_COLLECTION)
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();

    const items: FeedbackEntry[] = [];
    for (const doc of snap.docs) {
      const raw = doc.data() as Partial<FeedbackEntry>;
      const status = raw.status === 'resolved' ? 'resolved' : 'open';
      if (statusFilter === 'open' && status !== 'open') continue;
      if (statusFilter === 'resolved' && status !== 'resolved') continue;
      items.push({
        id: doc.id,
        kind: raw.kind === 'styles' ? 'styles' : 'general',
        status,
        createdAtIso: raw.createdAtIso ?? new Date().toISOString(),
        user: raw.user ?? { uid: 'unknown', username: 'Player', email: null, isGuest: false },
        layout: raw.layout ?? { reported: 'desktop', detected: 'desktop', viewport: null },
        message: raw.message ?? '',
        styles: raw.styles ?? null,
      });
    }

    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

/** Dev-only: mark a feedback pool entry resolved or reopen it. */
export async function PATCH(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    if (!isDevEmail(user.email)) {
      throw new ApiError(403, 'Developer access required');
    }

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(400, 'Invalid update');
    }

    const { id, status } = parsed.data;
    const ref = adminDb.collection(FEEDBACK_COLLECTION).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      throw new ApiError(404, 'Feedback entry not found');
    }

    await ref.update({
      status,
      resolvedAt: status === 'resolved' ? FieldValue.serverTimestamp() : null,
    });

    return NextResponse.json({ ok: true, id, status });
  } catch (error) {
    return handleApiError(error);
  }
}
