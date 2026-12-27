'use client';

import { useEffect } from 'react';

/**
 * The game you were last seated in, kept in this browser so that coming back to
 * the site (closed tab, crash, a link from somewhere else) can offer the way back.
 * It is only a hint: the alert checks with the server before it shows anything.
 */
export type ActiveGame = {
  /** 'play' = a word game (/play/…); 'game' = classic, either in its lobby or under way. */
  kind: 'play' | 'game';
  id: string;
  /** What to call it: "Twenty-One", "Classic versus". */
  label: string;
  at: number;
};

const KEY = 'wm:active-game';
const SNOOZE = 'wm:active-game:snoozed';
export const ACTIVE_GAME_EVENT = 'wm:active-game-change';

const emitChange = () => {
  try {
    window.dispatchEvent(new Event(ACTIVE_GAME_EVENT));
  } catch {
    /* ignore */
  }
};

export function readActiveGame(): ActiveGame | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as ActiveGame;
    // Anything older than a day is long over.
    return v && v.id && Date.now() - v.at < 24 * 3600_000 ? v : null;
  } catch {
    return null;
  }
}

export function rememberActiveGame(g: Omit<ActiveGame, 'at'>) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...g, at: Date.now() }));
    window.sessionStorage.removeItem(SNOOZE);
    emitChange();
  } catch {
    /* storage blocked */
  }
}

export function forgetActiveGame(id?: string) {
  try {
    const cur = readActiveGame();
    if (!id || cur?.id === id) {
      window.localStorage.removeItem(KEY);
      emitChange();
    }
  } catch {
    /* storage blocked */
  }
}

/** "Not now": don't ask again in this tab. */
export const snoozeActiveGame = (id: string) => {
  try {
    window.sessionStorage.setItem(SNOOZE, id);
    emitChange();
  } catch {
    /* storage blocked */
  }
};
export const isSnoozed = (id: string) => {
  try {
    return window.sessionStorage.getItem(SNOOZE) === id;
  } catch {
    return false;
  }
};

/** Call from a game screen: marks it as where you are while you're seated and it isn't over. */
export function useActiveGameMarker(game: Omit<ActiveGame, 'at'> | null, over: boolean) {
  const id = game?.id;
  const kind = game?.kind;
  const label = game?.label;
  useEffect(() => {
    if (!id || !kind) return;
    if (over) forgetActiveGame(id);
    else rememberActiveGame({ id, kind, label: label ?? 'your game' });
  }, [id, kind, label, over]);
}
