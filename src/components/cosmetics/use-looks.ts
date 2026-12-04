'use client';

import { useEffect, useState } from 'react';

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
 */
const cache = new Map<string, { at: number; v: PlayerLooks }>();
const waiting = new Map<string, ((v: PlayerLooks | null) => void)[]>();
const subscribers = new Map<string, Set<() => void>>();
let timer: number | null = null;
const TTL = 3 * 60_000;

function flush() {
  timer = null;
  const ids = Array.from(waiting.keys()).slice(0, 30);
  if (!ids.length) return;
  socialGet<{ looks: Record<string, PlayerLooks> }>(`/api/looks?ids=${ids.join(',')}`)
    .then(({ looks }) => {
      for (const id of ids) {
        const v = looks[id] ?? null;
        if (v) cache.set(id, { at: Date.now(), v });
        waiting.get(id)?.forEach((cb) => cb(v));
        waiting.delete(id);
      }
    })
    .catch(() => {
      for (const id of ids) {
        waiting.get(id)?.forEach((cb) => cb(null));
        waiting.delete(id);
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
  // Remember whose answer this is, so a seat that changes hands never wears the last player's face.
  const [held, setHeld] = useState<{ id: string; v: PlayerLooks | null } | null>(null);
  const [rev, setRev] = useState(0);
  const looks = !uid ? null : held?.id === uid ? held.v : cache.get(uid)?.v ?? null;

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
    const hit = cache.get(uid);
    if (hit && Date.now() - hit.at < TTL) return;
    let live = true;
    const list = waiting.get(uid) ?? [];
    list.push((v) => live && setHeld({ id: uid, v }));
    waiting.set(uid, list);
    if (!timer) timer = window.setTimeout(flush, 30);
    return () => {
      live = false;
    };
  }, [uid, rev]);

  return looks;
}
