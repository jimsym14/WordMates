'use client';

import { useEffect, useState } from 'react';

let users = 0;

/**
 * Tracks the *visual* viewport so full-screen layouts and chat sheets can sit
 * right above the phone keyboard (iOS ignores `interactive-widget`). Writes
 * `--app-h` and `--app-top` on <html> and reports whether a software keyboard
 * is likely open. Several components can use it at once; the variables are
 * removed only when the last one unmounts.
 */
export function useVisualViewport() {
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!vv) return;
    users += 1;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        root.style.setProperty('--app-h', `${Math.round(vv.height)}px`);
        root.style.setProperty('--app-top', `${Math.round(vv.offsetTop)}px`);
        const open = window.innerHeight - vv.height > 140;
        setKeyboardOpen(open);
        root.classList.toggle('wm-keyboard', open);
      });
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      users = Math.max(0, users - 1);
      if (users === 0) {
        root.style.removeProperty('--app-h');
        root.style.removeProperty('--app-top');
        root.classList.remove('wm-keyboard');
      }
    };
  }, []);

  return { keyboardOpen };
}
