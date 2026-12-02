import { useEffect, useMemo, useState } from 'react';
import { collection, documentId, onSnapshot, query, where } from 'firebase/firestore';
import { onValue, ref } from 'firebase/database';

import { useFirebase } from '@/components/firebase-provider';
import { SESSION_LOCK_COLLECTION, SESSION_STALE_MS } from '@/lib/session-lock-constants';

const PRESENCE_FRESH_MS = 65_000; // 2.5 × the 25 s presence beat

/**
 * Who's online, from two independent signals:
 *  1. Firestore `sessionLocks/{uid}`: every signed-in tab heartbeats it every 10 s.
 *     Fresh heartbeat (< ~33 s) means online. Readable under the current rules.
 *  2. RTDB `presence/{uid}`: instant offline via onDisconnect, and re-stamped every
 *     PRESENCE_BEAT_MS while a tab is visible. `online: true` only counts while that
 *     stamp is fresh, so a record left behind by a crash or sign-out can't stick.
 * RTDB decides when it has a record; the lock is the fallback. "Last seen" is the newest of the two.
 * Only the listed friends are watched (not the whole collection).
 */

export type Presence = { online: boolean; lastSeen: number | null };

const CHUNK = 30; // Firestore `in` limit

export function useFriendsPresence(userIds: string[]) {
  const { db, rtdb: database } = useFirebase();
  const key = useMemo(() => Array.from(new Set(userIds.filter(Boolean))).sort().join(','), [userIds]);
  const [locks, setLocks] = useState<Record<string, { lastSeen: number; expiresAt: number }>>({});
  const [rtdb, setRtdb] = useState<Record<string, { online: boolean; lastSeen: number | null }>>({});
  const [now, setNow] = useState(() => Date.now());
  const [skew, setSkew] = useState(0); // server clock minus ours, from RTDB

  // Re-evaluate staleness without waiting for a snapshot.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!db || !key) return;
    const ids = key.split(',');
    const unsubs: (() => void)[] = [];
    for (let i = 0; i < ids.length; i += CHUNK) {
      const chunk = ids.slice(i, i + CHUNK);
      const q = query(collection(db, SESSION_LOCK_COLLECTION), where(documentId(), 'in', chunk));
      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            setLocks((prev) => {
              const next = { ...prev };
              chunk.forEach((id) => delete next[id]);
              snap.forEach((d) => {
                const data = d.data();
                next[d.id] = {
                  lastSeen: typeof data.lastSeenAtMillis === 'number' ? data.lastSeenAtMillis : 0,
                  expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : 0,
                };
              });
              return next;
            });
          },
          () => {}
        )
      );
    }
    return () => unsubs.forEach((u) => u());
  }, [db, key]);

  useEffect(() => {
    if (!database) return;
    return onValue(ref(database, '.info/serverTimeOffset'), (snap) => setSkew(Number(snap.val()) || 0), () => {});
  }, [database]);

  useEffect(() => {
    if (!key || !database) return;
    const unsubs = key.split(',').map((id) =>
      onValue(
        ref(database, `presence/${id}`),
        (snap) => {
          const v = snap.val() as { online?: boolean; lastSeen?: number } | null;
          setRtdb((prev) => ({ ...prev, [id]: { online: Boolean(v?.online), lastSeen: typeof v?.lastSeen === 'number' ? v.lastSeen : null } }));
        },
        () => {}
      )
    );
    return () => unsubs.forEach((u) => u());
  }, [key, database]);

  return useMemo(() => {
    const out: Record<string, Presence> = {};
    if (!key) return out;
    key.split(',').forEach((id) => {
      const lock = locks[id];
      const fresh = Boolean(lock && lock.expiresAt > now && now - lock.lastSeen <= SESSION_STALE_MS * 1.1);
      const live = rtdb[id];
      const liveFresh = Boolean(live?.online && live.lastSeen && now + skew - live.lastSeen <= PRESENCE_FRESH_MS);
      out[id] = {
        // RTDB stamps are server time, so when that record exists it decides.
        // The lock (client clock) only fills in when RTDB is unreadable or empty.
        online: live?.lastSeen ? liveFresh : fresh,
        lastSeen: Math.max(lock?.lastSeen ?? 0, live?.lastSeen ?? 0) || null,
      };
    });
    return out;
  }, [key, locks, rtdb, now, skew]);
}

export function lastSeenLabel(ts: number | null, now = Date.now()) {
  if (!ts) return 'Offline';
  const m = Math.floor((now - ts) / 60_000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d < 7 ? `${d}d ago` : new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
