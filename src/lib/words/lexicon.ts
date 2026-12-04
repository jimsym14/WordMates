'use client';

/**
 * Client-side dictionary. Each length's word list is fetched once from
 * /public/words (static, CDN-cacheable), turned into a Set, and kept in memory,
 * so validating a guess is instant instead of a network round-trip per submit.
 */
const cache = new Map<number, Set<string>>();
const inflight = new Map<number, Promise<Set<string> | null>>();

export function loadLexicon(length: number): Promise<Set<string> | null> {
  const hit = cache.get(length);
  if (hit) return Promise.resolve(hit);
  const pending = inflight.get(length);
  if (pending) return pending;

  const task = fetch(`/words/valid-${length}.txt?v=2`, { cache: 'force-cache' })
    .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
    .then((text) => {
      const set = new Set(text.split('\n').map((w) => w.trim()).filter(Boolean));
      cache.set(length, set);
      return set;
    })
    .catch((error) => {
      console.warn('Lexicon load failed, falling back to API', error);
      return null;
    })
    .finally(() => inflight.delete(length));

  inflight.set(length, task);
  return task;
}

/** Warm the dictionary early (e.g. when a match screen mounts). */
export function prefetchLexicon(length: number) {
  void loadLexicon(length);
}

/** Synchronous check when the list is already loaded; `null` means unknown yet. */
export function isKnownWordSync(word: string, length: number): boolean | null {
  const set = cache.get(length);
  return set ? set.has(word.toLowerCase()) : null;
}

export async function isValidGuess(word: string, length: number): Promise<boolean> {
  const normalized = word.trim().toLowerCase();
  if (normalized.length !== length || !/^[a-z]+$/.test(normalized)) return false;
  const set = await loadLexicon(length);
  if (set) return set.has(normalized);
  try {
    const url = `/api/words/validate?word=${encodeURIComponent(normalized)}&length=${length}`;
    const res = await fetch(url);
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data.valid);
  } catch {
    return false;
  }
}
