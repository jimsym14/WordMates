'use client';

import { useEffect } from 'react';

const EDITABLE_SELECTOR = 'input, textarea, [contenteditable="true"], [contenteditable=""]';
const INTERACTIVE_OR_MEDIA_SELECTOR =
  'a, button, [role="button"], [role="link"], [role="tab"], [role="menuitem"], summary, label, img, svg, video, canvas';

function toElement(target: EventTarget | null): Element | null {
  if (target instanceof Element) return target;
  if (target instanceof Node) return target.parentElement;
  return null;
}

export function InteractionGuard() {
  useEffect(() => {
    const onDragStart = (e: DragEvent) => {
      const el = toElement(e.target);
      if (el?.closest('[data-allow-native-drag="true"]') || el?.closest(EDITABLE_SELECTOR)) return;
      e.preventDefault();
    };

    const onSelectStart = (e: Event) => {
      const el = toElement(e.target);
      if (!el) return;
      if (el.closest(EDITABLE_SELECTOR) || el.closest('code, pre')) return;
      if (el.closest(INTERACTIVE_OR_MEDIA_SELECTOR)) {
        e.preventDefault();
        return;
      }
      if (el.closest('.select-text, .select-all')) return;
      e.preventDefault();
    };

    const onContextMenu = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      const el = toElement(e.target);
      if (!el) return;
      if (el.closest(EDITABLE_SELECTOR)) return;
      if (el.closest(INTERACTIVE_OR_MEDIA_SELECTOR)) {
        e.preventDefault();
        return;
      }
      if (el.closest('.select-text, .select-all, code, pre')) return;
      const isTouch =
        (e as MouseEvent & { pointerType?: string }).pointerType === 'touch' ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
      if (isTouch) e.preventDefault();
    };

    document.addEventListener('dragstart', onDragStart, { capture: true });
    document.addEventListener('selectstart', onSelectStart);
    document.addEventListener('contextmenu', onContextMenu);

    return () => {
      document.removeEventListener('dragstart', onDragStart, { capture: true });
      document.removeEventListener('selectstart', onSelectStart);
      document.removeEventListener('contextmenu', onContextMenu);
    };
  }, []);

  return null;
}
