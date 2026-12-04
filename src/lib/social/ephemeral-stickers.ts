import crypto from 'node:crypto';

import { adminRtdb } from '@/lib/firebase-admin';
import type { ParsedStickerImage } from './stickers';

type EphemeralStickerRecord = {
  chatId: string;
  mime: 'image/webp' | 'image/png';
  data: string;
  width: number;
  height: number;
  createdAt: number;
  expiresAt: number;
};

type EphemeralIndexEntry = {
  chatId: string;
  createdAt: number;
  expiresAt: number;
};

type MemoryFallbackEntry = EphemeralStickerRecord & {
  id: string;
  bytes: Buffer;
};

/**
 * Ephemeral store for temporary game/lobby stickers backed by Firebase Realtime
 * Database (RTDB) so stickers work reliably across Vercel's stateless serverless
 * instances while still vanishing automatically after the match or TTL.
 *
 * Falls back to in-memory storage only if RTDB isn't configured.
 */
const EPHEMERAL_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours max lifetime
const POST_MATCH_GRACE_MS = 2 * 60 * 1000; // 2 minutes after match ends
const MAX_TOTAL_EPHEMERAL = 400;
const MAX_PER_CHAT = 50;
const STICKER_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

const DATA_ROOT = 'ephemeral_stickers';
const INDEX_ROOT = 'ephemeral_stickers_index';

const globalStore = globalThis as typeof globalThis & {
  __wordmatesEphemeralStickers?: Map<string, MemoryFallbackEntry>;
};
const memoryStore =
  globalStore.__wordmatesEphemeralStickers ?? new Map<string, MemoryFallbackEntry>();
if (!globalStore.__wordmatesEphemeralStickers) {
  globalStore.__wordmatesEphemeralStickers = memoryStore;
}

function pruneMemoryStore() {
  const now = Date.now();
  for (const [id, entry] of memoryStore) {
    if (entry.expiresAt <= now) memoryStore.delete(id);
  }
  while (memoryStore.size > MAX_TOTAL_EPHEMERAL) {
    const oldestKey = memoryStore.keys().next().value;
    if (!oldestKey) break;
    memoryStore.delete(oldestKey);
  }
}

async function pruneRtdbStore(chatId: string) {
  if (!adminRtdb) return;
  const snap = await adminRtdb.ref(INDEX_ROOT).get();
  if (!snap.exists()) return;

  const index = snap.val() as Record<string, EphemeralIndexEntry> | null;
  if (!index) return;

  const now = Date.now();
  const removals: Record<string, null> = {};
  const activeAll: Array<[string, EphemeralIndexEntry]> = [];
  const activeInChat: Array<[string, EphemeralIndexEntry]> = [];

  for (const [id, entry] of Object.entries(index)) {
    if (!entry || typeof entry.expiresAt !== 'number' || entry.expiresAt <= now) {
      removals[`${DATA_ROOT}/${id}`] = null;
      removals[`${INDEX_ROOT}/${id}`] = null;
    } else {
      activeAll.push([id, entry]);
      if (entry.chatId === chatId) activeInChat.push([id, entry]);
    }
  }

  // Keep per-chat active count bounded
  if (activeInChat.length >= MAX_PER_CHAT) {
    activeInChat.sort((a, b) => (a[1].createdAt ?? 0) - (b[1].createdAt ?? 0));
    const excess = activeInChat.length - MAX_PER_CHAT + 1;
    for (let i = 0; i < excess; i++) {
      const id = activeInChat[i][0];
      removals[`${DATA_ROOT}/${id}`] = null;
      removals[`${INDEX_ROOT}/${id}`] = null;
    }
  }

  // Keep global RTDB footprint bounded
  if (activeAll.length >= MAX_TOTAL_EPHEMERAL) {
    activeAll.sort((a, b) => (a[1].createdAt ?? 0) - (b[1].createdAt ?? 0));
    const excess = activeAll.length - MAX_TOTAL_EPHEMERAL + 1;
    for (let i = 0; i < excess; i++) {
      const id = activeAll[i][0];
      removals[`${DATA_ROOT}/${id}`] = null;
      removals[`${INDEX_ROOT}/${id}`] = null;
    }
  }

  if (Object.keys(removals).length > 0) {
    await adminRtdb.ref().update(removals);
  }
}

export async function saveEphemeralSticker(chatId: string, parsed: ParsedStickerImage) {
  const now = Date.now();
  const expiresAt = now + EPHEMERAL_TTL_MS;
  const id = `tmp_${crypto.randomBytes(10).toString('base64url')}`;

  if (adminRtdb) {
    const record: EphemeralStickerRecord = {
      chatId,
      mime: parsed.mime,
      data: parsed.base64,
      width: parsed.width,
      height: parsed.height,
      createdAt: now,
      expiresAt,
    };
    const indexEntry: EphemeralIndexEntry = {
      chatId,
      createdAt: now,
      expiresAt,
    };

    await adminRtdb.ref().update({
      [`${DATA_ROOT}/${id}`]: record,
      [`${INDEX_ROOT}/${id}`]: indexEntry,
    });

    // Best-effort sweep of expired/excess entries so RTDB stays clean.
    void pruneRtdbStore(chatId).catch((err) => {
      console.warn('Ephemeral sticker prune failed:', err);
    });
  } else {
    pruneMemoryStore();
    const chatEntries = Array.from(memoryStore.values()).filter((e) => e.chatId === chatId);
    if (chatEntries.length >= MAX_PER_CHAT) {
      const oldest = chatEntries[0];
      if (oldest) memoryStore.delete(oldest.id);
    }
    memoryStore.set(id, {
      id,
      chatId,
      mime: parsed.mime,
      data: parsed.base64,
      bytes: parsed.bytes,
      width: parsed.width,
      height: parsed.height,
      createdAt: now,
      expiresAt,
    });
  }

  return {
    id,
    url: `/api/stickers/ephemeral/${id}`,
    width: parsed.width,
    height: parsed.height,
    ephemeral: true as const,
  };
}

export async function getEphemeralStickerPayload(id: string): Promise<ParsedStickerImage | null> {
  if (!STICKER_ID_RE.test(id)) return null;

  if (adminRtdb) {
    const snap = await adminRtdb.ref(`${DATA_ROOT}/${id}`).get();
    if (!snap.exists()) return null;
    const record = snap.val() as Partial<EphemeralStickerRecord> | null;
    if (!record || typeof record.data !== 'string') return null;

    if (typeof record.expiresAt === 'number' && record.expiresAt <= Date.now()) {
      void adminRtdb
        .ref()
        .update({
          [`${DATA_ROOT}/${id}`]: null,
          [`${INDEX_ROOT}/${id}`]: null,
        })
        .catch(() => {});
      return null;
    }

    const mime = record.mime === 'image/png' ? 'image/png' : 'image/webp';
    const bytes = Buffer.from(record.data, 'base64');
    if (bytes.length < 32) return null;
    const hash = crypto.createHash('sha256').update(bytes).digest('hex');
    const width = typeof record.width === 'number' && Number.isFinite(record.width) ? Math.max(48, Math.min(512, Math.round(record.width))) : 256;
    const height = typeof record.height === 'number' && Number.isFinite(record.height) ? Math.max(48, Math.min(512, Math.round(record.height))) : 256;
    return { mime, base64: record.data, bytes, hash, width, height };
  }

  const entry = memoryStore.get(id);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryStore.delete(id);
    return null;
  }
  const hash = crypto.createHash('sha256').update(entry.bytes).digest('hex');
  return {
    mime: entry.mime,
    base64: entry.data,
    bytes: entry.bytes,
    hash,
    width: entry.width,
    height: entry.height,
  };
}

export async function getEphemeralSticker(
  id: string
): Promise<{ bytes: Buffer; mime: 'image/webp' | 'image/png' } | null> {
  if (!STICKER_ID_RE.test(id)) return null;

  if (adminRtdb) {
    const snap = await adminRtdb.ref(`${DATA_ROOT}/${id}`).get();
    if (!snap.exists()) return null;
    const record = snap.val() as Partial<EphemeralStickerRecord> | null;
    if (!record || typeof record.data !== 'string') return null;

    if (typeof record.expiresAt === 'number' && record.expiresAt <= Date.now()) {
      void adminRtdb
        .ref()
        .update({
          [`${DATA_ROOT}/${id}`]: null,
          [`${INDEX_ROOT}/${id}`]: null,
        })
        .catch(() => {});
      return null;
    }

    const mime = record.mime === 'image/png' ? 'image/png' : 'image/webp';
    return { bytes: Buffer.from(record.data, 'base64'), mime };
  }

  const entry = memoryStore.get(id);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryStore.delete(id);
    return null;
  }
  return { bytes: entry.bytes, mime: entry.mime };
}

/**
 * Shortens the expiry of all ephemeral stickers in a finished match/lobby chat
 * so players can still see them briefly on the victory screen, then they vanish.
 */
export async function expireEphemeralStickersForChat(chatId: string) {
  const newExpiry = Date.now() + POST_MATCH_GRACE_MS;

  if (adminRtdb) {
    const snap = await adminRtdb.ref(INDEX_ROOT).get();
    if (!snap.exists()) return;
    const index = snap.val() as Record<string, EphemeralIndexEntry> | null;
    if (!index) return;

    const updates: Record<string, number> = {};
    for (const [id, entry] of Object.entries(index)) {
      if (entry?.chatId === chatId && entry.expiresAt > newExpiry) {
        updates[`${DATA_ROOT}/${id}/expiresAt`] = newExpiry;
        updates[`${INDEX_ROOT}/${id}/expiresAt`] = newExpiry;
      }
    }
    if (Object.keys(updates).length > 0) {
      await adminRtdb.ref().update(updates);
    }
    return;
  }

  for (const entry of memoryStore.values()) {
    if (entry.chatId === chatId && entry.expiresAt > newExpiry) {
      entry.expiresAt = newExpiry;
    }
  }
}
