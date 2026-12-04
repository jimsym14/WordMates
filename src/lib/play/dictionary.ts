'use client';

/** The 3–8 letter dictionary for the word games, fetched once and kept in memory. */
let cache: Set<string> | null = null;
let inflight: Promise<Set<string>> | null = null;

export function loadPlayDictionary(): Promise<Set<string>> {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = fetch('/words/play.txt?v=2', { cache: 'force-cache' })
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((t) => {
      cache = new Set(t.split('\n'));
      return cache;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}
