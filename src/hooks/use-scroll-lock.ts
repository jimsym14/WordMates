'use client';

import { useEffect } from 'react';

let locks = 0;

/**
 * Stops the page itself from scrolling or rubber-banding while a full-screen
 * screen or overlay is up (game boards, countdowns, win/loss, the newspaper).
 * Counted, so stacked overlays release it only when the last one closes.
 * Inner panels that need to scroll still can (give them overflow-y-auto).
 */
export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    locks += 1;
    root.classList.add('wm-noscroll');
    return () => {
      locks = Math.max(0, locks - 1);
      if (locks === 0) root.classList.remove('wm-noscroll');
    };
  }, [active]);
}
