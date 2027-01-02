'use client';

import { useEffect, useState } from 'react';

export type DailyGameKey =
  | 'atlas'
  | 'etymology'
  | 'language'
  | 'outline'
  | 'connections'
  | 'wordsearch'
  | 'phrasebook'
  | 'greek'
  | 'spanish';

const DAILY_EVENT = 'wm:daily-status-change';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Checks localStorage to see whether today's Daily challenge for a standalone game
 * has already been completed. Used to show the featured Daily card once until done.
 */
export function isStandaloneDailyDone(game: DailyGameKey, date = todayIso()): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (game === 'connections') {
      const raw = window.localStorage.getItem('wm:headlines:v1');
      if (!raw) return false;
      const parsed = JSON.parse(raw) as { runs?: Record<string, { done?: boolean }> };
      return Boolean(parsed.runs?.[`daily:${date}`]?.done);
    }
    const keyMap: Record<Exclude<DailyGameKey, 'connections'>, string> = {
      atlas: 'wm:atlas-daily-v1',
      etymology: 'wm:rootline-daily-v1',
      language: 'wm:foreign-press-daily-v1',
      outline: 'wm:borderline-daily-v1',
      wordsearch: 'wm:wordsearch-daily-v1',
      phrasebook: 'wm:phrasebook-daily-v1',
      greek: 'wm:greek-daily-v1',
      spanish: 'wm:spanish-daily-v1',
    };
    const raw = window.localStorage.getItem(keyMap[game]);
    if (!raw) return false;
    const saved = JSON.parse(raw) as { date?: string; done?: boolean };
    return saved.date === date && Boolean(saved.done);
  } catch {
    return false;
  }
}

export function markStandaloneDailyChanged(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event(DAILY_EVENT));
  } catch {
    /* ignore */
  }
}

export function useStandaloneDailyDone(game: DailyGameKey): boolean {
  const [done, setDone] = useState(false);

  useEffect(() => {
    const sync = () => setDone(isStandaloneDailyDone(game));
    sync();
    window.addEventListener(DAILY_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(DAILY_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [game]);

  return done;
}
