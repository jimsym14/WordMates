'use client';

import { useEffect, useState } from 'react';

import { useFirebase } from '@/components/firebase-provider';
import { socialGet } from '@/lib/social-client';
import type { PatternColors } from '@/lib/rewards/palettes';

export type PlayerLooks = {
  photo?: string | null;
  frame: string;
  frameColors?: PatternColors | null;
  ink: string;
  title: string;
  banner: string;
  bannerColors?: PatternColors | null;
  paper?: string;
};

/**
 * Shared, batched lookup of how players look. Every name, avatar and banner on
 * screen asks here; requests made in the same tick go out as one call, and
 * answers are cached for a few minutes so nothing flickers between screens.
 *
 * Waits for Firebase Auth to be ready before fetching and retries transient
 * failures automatically so banners/frames/names never get stuck blank.
 */
const cache = new Map<string, { at: number; v: PlayerLooks }>();
const waiting = new Map<string, ((v: PlayerLooks | null, failed?: boolean) => void)[]>();
const subscribers = new Map<string, Set<() => void>>();
let timer: number | null = null;
const TTL = 3 * 60_000;

function flush() {
  timer = null;
  const ids = Array.from(waiting.keys()).slice(0, 30);
  if (!ids.length) return;
  const callbacks = new Map<string, ((v: PlayerLooks | null, failed?: boolean) => void)[]>();
  for (const id of ids) {
    callbacks.set(id, waiting.get(id) ?? []);
    waiting.delete(id);
  }
  socialGet<{ looks: Record<string, PlayerLooks> }>(`/api/looks?ids=${ids.join(',')}`)
    .then(({ looks }) => {
      for (const id of ids) {
        const v = looks[id] ?? null;
        if (v) cache.set(id, { at: Date.now(), v });
        callbacks.get(id)?.forEach((cb) => cb(v, false));
      }
    })
    .catch(() => {
      for (const id of ids) {
        callbacks.get(id)?.forEach((cb) => cb(null, true));
      }
    })
    .finally(() => {
      if (waiting.size && !timer) timer = window.setTimeout(flush, 30);
    });
}

/** Forget a player's cached look and tell any live views of that player to refetch. */
export const forgetLooks = (uid: string) => {
  cache.delete(uid);
  subscribers.get(uid)?.forEach((fn) => fn());
};

export function useLooks(uid: string | null | undefined) {
  const { user, loading: authLoading } = useFirebase();
  // Remember whose answer this is, so a seat that changes hands never wears the last player's face.
  const [held, setHeld] = useState<{ id: string; v: PlayerLooks | null } | null>(null);
  const [rev, setRev] = useState(0);
  const cached = uid ? cache.get(uid)?.v ?? null : null;
  const looks = !uid ? null : held?.id === uid && held.v ? held.v : cached;

  useEffect(() => {
    if (!uid || uid === 'bot') return;
    const ping = () => setRev((n) => n + 1);
    let set = subscribers.get(uid);
    if (!set) {
      set = new Set();
      subscribers.set(uid, set);
    }
    set.add(ping);
    return () => {
      set?.delete(ping);
      if (set?.size === 0) subscribers.delete(uid);
    };
  }, [uid]);

  useEffect(() => {
    if (!uid || uid === 'bot') return;
    // Wait until Firebase auth has resolved a user so /api/looks never fails with a premature 401.
    if (authLoading || !user) return;
    const hit = cache.get(uid);
    if (hit && Date.now() - hit.at < TTL) return;

    let live = true;
    let retryTimer: number | null = null;
    let attempts = 0;

    const enqueue = () => {
      if (!live) return;
      const list = waiting.get(uid) ?? [];
      list.push((v, failed) => {
        if (!live) return;
        if (v) {
          setHeld({ id: uid, v });
          return;
        }
        if (failed && attempts < 2) {
          attempts += 1;
          retryTimer = window.setTimeout(enqueue, attempts * 900);
        }
      });
      waiting.set(uid, list);
      if (!timer) timer = window.setTimeout(flush, 30);
    };

    enqueue();

    return () => {
      live = false;
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, [uid, rev, user, authLoading]);

  return looks;
}
