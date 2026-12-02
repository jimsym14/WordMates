'use client';

import { useEffect, useState } from 'react';

/**
 * Tracks the *visual* viewport so a full-screen game layout can shrink above the
 * phone keyboard (iOS ignores `interactive-widget`). Writes `--app-h` on <html>
 * and reports whether a software keyboard is likely open.
 */
export function useVisualViewport() {
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!vv) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        root.style.setProperty('--app-h', `${Math.round(vv.height)}px`);
        root.style.setProperty('--app-top', `${Math.round(vv.offsetTop)}px`);
        setKeyboardOpen(window.innerHeight - vv.height > 140);
      });
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      cancelAnimationFrame(frame);
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      root.style.removeProperty('--app-h');
      root.style.removeProperty('--app-top');
    };
  }, []);

  return { keyboardOpen };
}
