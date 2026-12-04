import crypto from 'node:crypto';
import { Timestamp } from 'firebase-admin/firestore';

import { adminDb } from '@/lib/firebase-admin';
import {
  MAX_STICKER_DATA_URL_CHARS,
  MAX_USER_STICKERS,
  USER_STICKERS_COLLECTION,
} from './constants';
import { ApiError } from './errors';

const STICKER_DATA_URL_RE = /^data:(image\/(?:webp|png));base64,([A-Za-z0-9+/=]+)$/;
const STICKER_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

export type SavedStickerSummary = {
  id: string;
  url: string;
  width: number;
  height: number;
  createdAt: string | null;
};

export type ParsedStickerImage = {
  mime: 'image/webp' | 'image/png';
  base64: string;
  bytes: Buffer;
  hash: string;
  width: number;
  height: number;
};

const clampStickerDim = (value: unknown, fallback = 256) => {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(48, Math.min(512, n));
};

export function parseStickerImagePayload(body: {
  image?: unknown;
  width?: unknown;
  height?: unknown;
}): ParsedStickerImage {
  if (typeof body.image !== 'string') {
    throw new ApiError(400, 'Paste a sticker image first', { code: 'invalid_sticker' });
  }
  if (body.image.length > MAX_STICKER_DATA_URL_CHARS) {
    throw new ApiError(413, 'That sticker is a bit too big — try another one', {
      code: 'sticker_too_large',
    });
  }
  const match = body.image.match(STICKER_DATA_URL_RE);
  if (!match) {
    throw new ApiError(400, 'Stickers must be WebP or PNG images', { code: 'invalid_sticker_format' });
  }
  const mime = match[1] as 'image/webp' | 'image/png';
  const base64 = match[2];
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length < 32) {
    throw new ApiError(400, 'Sticker image looks empty', { code: 'invalid_sticker' });
  }
  const hash = crypto.createHash('sha256').update(bytes).digest('hex');

  return {
    mime,
    base64,
    bytes,
    hash,
    width: clampStickerDim(body.width, 256),
    height: clampStickerDim(body.height, 256),
  };
}

export async function listUserStickers(ownerId: string): Promise<SavedStickerSummary[]> {
  const snapshot = await adminDb
    .collection(USER_STICKERS_COLLECTION)
    .where('ownerId', '==', ownerId)
    .get();

  return snapshot.docs
    .map((doc) => {
      const data = doc.data() ?? {};
      const createdMs = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0;
      return {
        id: doc.id,
        url: `/api/stickers/${doc.id}`,
        width: clampStickerDim(data.width, 256),
        height: clampStickerDim(data.height, 256),
        createdAt: createdMs ? new Date(createdMs).toISOString() : null,
        _createdMs: createdMs,
      };
    })
    .sort((a, b) => b._createdMs - a._createdMs)
    .map(({ _createdMs: _, ...rest }) => rest);
}

export async function saveUserSticker(
  ownerId: string,
  parsed: ParsedStickerImage,
  replaceIds?: string[]
): Promise<{ sticker: SavedStickerSummary; duplicate: boolean; removedIds: string[] }> {
  const existingSnapshot = await adminDb
    .collection(USER_STICKERS_COLLECTION)
    .where('ownerId', '==', ownerId)
    .get();

  const duplicateDoc = existingSnapshot.docs.find((doc) => doc.data()?.hash === parsed.hash);
  if (duplicateDoc) {
    const data = duplicateDoc.data() ?? {};
    const createdAt =
      data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : null;
    return {
      duplicate: true,
      removedIds: [],
      sticker: {
        id: duplicateDoc.id,
        url: `/api/stickers/${duplicateDoc.id}`,
        width: clampStickerDim(data.width, parsed.width),
        height: clampStickerDim(data.height, parsed.height),
        createdAt,
      },
    };
  }

  const requestedReplace = new Set(
    Array.isArray(replaceIds)
      ? replaceIds.filter((id): id is string => typeof id === 'string' && STICKER_ID_RE.test(id))
      : []
  );
  const docsToDelete = existingSnapshot.docs.filter((doc) => requestedReplace.has(doc.id));
  const remainingCount = existingSnapshot.size - docsToDelete.length;

  if (remainingCount >= MAX_USER_STICKERS) {
    throw new ApiError(
      409,
      `Your sticker sheet is full (${MAX_USER_STICKERS}/${MAX_USER_STICKERS}). Remove one to make room.`,
      { code: 'sticker_cap_reached' }
    );
  }

  const removedIds: string[] = [];
  if (docsToDelete.length > 0) {
    const batch = adminDb.batch();
    for (const doc of docsToDelete) {
      batch.delete(doc.ref);
      removedIds.push(doc.id);
    }
    await batch.commit();
  }

  const now = Timestamp.now();
  const docRef = await adminDb.collection(USER_STICKERS_COLLECTION).add({
    ownerId,
    hash: parsed.hash,
    mime: parsed.mime,
    data: parsed.base64,
    width: parsed.width,
    height: parsed.height,
    createdAt: now,
  });

  return {
    duplicate: false,
    removedIds,
    sticker: {
      id: docRef.id,
      url: `/api/stickers/${docRef.id}`,
      width: parsed.width,
      height: parsed.height,
      createdAt: now.toDate().toISOString(),
    },
  };
}

export async function deleteUserSticker(ownerId: string, stickerId: string): Promise<void> {
  if (!STICKER_ID_RE.test(stickerId)) {
    throw new ApiError(400, 'Invalid sticker id', { code: 'invalid_sticker_id' });
  }
  const ref = adminDb.collection(USER_STICKERS_COLLECTION).doc(stickerId);
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    throw new ApiError(404, 'Sticker not found', { code: 'sticker_not_found' });
  }
  const data = snapshot.data() ?? {};
  if (data.ownerId !== ownerId) {
    throw new ApiError(403, 'You can only remove your own stickers', { code: 'forbidden' });
  }
  await ref.delete();
}

export async function getStoredStickerPayload(
  stickerId: string
): Promise<ParsedStickerImage | null> {
  if (!STICKER_ID_RE.test(stickerId)) return null;
  const snapshot = await adminDb.collection(USER_STICKERS_COLLECTION).doc(stickerId).get();
  if (!snapshot.exists) return null;
  const data = snapshot.data() ?? {};
  if (typeof data.data !== 'string') return null;
  const mime = data.mime === 'image/png' ? 'image/png' : 'image/webp';
  const bytes = Buffer.from(data.data, 'base64');
  if (bytes.length < 32) return null;
  const hash =
    typeof data.hash === 'string' && data.hash.length > 0
      ? data.hash
      : crypto.createHash('sha256').update(bytes).digest('hex');
  return {
    mime,
    base64: data.data,
    bytes,
    hash,
    width: clampStickerDim(data.width, 256),
    height: clampStickerDim(data.height, 256),
  };
}

export async function getStoredStickerBinary(
  stickerId: string
): Promise<{ bytes: Buffer; mime: 'image/webp' | 'image/png' } | null> {
  if (!STICKER_ID_RE.test(stickerId)) return null;
  const snapshot = await adminDb.collection(USER_STICKERS_COLLECTION).doc(stickerId).get();
  if (!snapshot.exists) return null;
  const data = snapshot.data() ?? {};
  if (typeof data.data !== 'string') return null;
  const mime = data.mime === 'image/png' ? 'image/png' : 'image/webp';
  return {
    bytes: Buffer.from(data.data, 'base64'),
    mime,
  };
}
