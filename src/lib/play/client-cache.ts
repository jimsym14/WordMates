import { socialGet } from '@/lib/social-client';
import type { PlayView } from '@/lib/play/server';

type Entry = {
  view: PlayView;
  fetchedAt: number;
};

const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<PlayView>>();
const MAX_CACHE = 160;

function trimCache() {
  if (cache.size <= MAX_CACHE) return;
  const oldestKey = cache.keys().next().value;
  if (oldestKey) cache.delete(oldestKey);
}

export function getCachedPlayView(uid: string | null, id: string): PlayView | null {
  return uid ? cache.get(JSON.stringify([uid, id]))?.view ?? null : null;
}

export function setCachedPlayView(uid: string | null, id: string, view: PlayView): void {
  if (!uid) return;
  const key = JSON.stringify([uid, id]);
  // An action can complete while an older read is still in flight.
  inflight.delete(key);
  cache.delete(key);
  cache.set(key, { view, fetchedAt: Date.now() });
  trimCache();
}

export function fetchPlayView(uid: string | null, id: string, opts?: { force?: boolean }): Promise<PlayView> {
  const read = () => socialGet<PlayView>(`/api/play/${encodeURIComponent(id)}`);
  if (!uid) return read();
  const key = JSON.stringify([uid, id]);
  const existing = cache.get(key);
  // Even finished games change when a rival starts a rematch.
  if (!opts?.force && existing?.view.status === 'done' && Date.now() - existing.fetchedAt < 30_000) {
    return Promise.resolve(existing.view);
  }
  const running = inflight.get(key);
  if (running && !opts?.force) return running;

  const promise: Promise<PlayView> = read()
    .then((view): PlayView | Promise<PlayView> => {
      if (inflight.get(key) !== promise) return inflight.get(key) ?? cache.get(key)?.view ?? view;
      setCachedPlayView(uid, id, view);
      return view;
    })
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });

  inflight.set(key, promise);
  return promise;
}
