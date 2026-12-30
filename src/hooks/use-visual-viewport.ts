'use client';

import { useEffect, useState } from 'react';

let users = 0;
/** Tallest visible area seen in this orientation: the screen with no keyboard. */
let fullHeight = 0;

const editable = (el: Element | null) =>
  !!el && (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'range', 'button', 'submit'].includes(el.type)) || (el as HTMLElement).isContentEditable);

/**
 * Tracks the *visual* viewport so full-screen layouts and chat sheets can sit
 * right above the phone keyboard. Writes `--app-h` and `--app-top` on <html>
 * and reports whether a software keyboard is open.
 *
 * The keyboard test compares against the tallest height seen (not
 * window.innerHeight): on Android with `interactive-widget=resizes-content`
 * both shrink together, so the old innerHeight test never fired there.
 * While it's open, <html> gets `wm-keyboard`, which hides the tab bar and
 * floating buttons so the chat gets every pixel.
 */
export function useVisualViewport() {
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!vv) return;
    users += 1;
    let frame = 0;
    let focusOutTimer: number | null = null;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const h = vv.height;
        if (!editable(document.activeElement)) fullHeight = Math.max(fullHeight, h, window.innerHeight);
        else fullHeight = Math.max(fullHeight, h);
        root.style.setProperty('--app-h', `${Math.round(h)}px`);
        root.style.setProperty('--app-top', `${Math.round(vv.offsetTop)}px`);
        const open = fullHeight - h > 120 && editable(document.activeElement);
        setKeyboardOpen(open);
        root.classList.toggle('wm-keyboard', open);
      });
    };
    const onFocusOut = () => {
      if (focusOutTimer !== null) window.clearTimeout(focusOutTimer);
      focusOutTimer = window.setTimeout(() => {
        focusOutTimer = null;
        if (!editable(document.activeElement)) {
          fullHeight = Math.max(fullHeight, vv.height, window.innerHeight);
          setKeyboardOpen(false);
          root.classList.remove('wm-keyboard');
          root.style.setProperty('--app-h', `${Math.round(vv.height)}px`);
          root.style.setProperty('--app-top', `${Math.round(vv.offsetTop)}px`);
        }
      }, 120);
    };
    const reset = () => {
      fullHeight = 0;
      update();
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    window.addEventListener('orientationchange', reset);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      cancelAnimationFrame(frame);
      if (focusOutTimer !== null) window.clearTimeout(focusOutTimer);
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      window.removeEventListener('orientationchange', reset);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', onFocusOut);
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
