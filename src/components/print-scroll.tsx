'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, type HTMLAttributes, type PointerEvent } from 'react';

import { cn } from '@/lib/utils';

/**
 * A scroll area with our own scrollbar: an ink slug on a perforated rail.
 * The native bar is hidden, so it looks the same on phones (where the system
 * bar can't be styled) as on desktop. The thumb can be dragged.
 */
export const PrintScroll = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { contentClassName?: string }>(function PrintScroll(
  { children, className, contentClassName, ...scrollerProps },
  ref
) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; top: number } | null>(null);
  useImperativeHandle(ref, () => scroller.current as HTMLDivElement);

  // Written straight to the DOM: scrolling must not re-render the popup.
  const sync = useCallback(() => {
    const s = scroller.current;
    const r = rail.current;
    const t = thumb.current;
    if (!s || !r || !t) return;
    const max = s.scrollHeight - s.clientHeight;
    r.hidden = max <= 1;
    if (r.hidden) return;
    const track = r.clientHeight;
    const size = Math.max(32, (s.clientHeight / s.scrollHeight) * track);
    t.style.height = `${size}px`;
    t.style.transform = `translateY(${(Math.min(max, Math.max(0, s.scrollTop)) / max) * (track - size)}px)`;
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(sync);
    if (scroller.current) observer.observe(scroller.current);
    if (content.current) observer.observe(content.current);
    sync();
    return () => observer.disconnect();
  }, [sync]);

  const move = (e: PointerEvent) => {
    const s = scroller.current;
    const r = rail.current;
    const t = thumb.current;
    if (!drag.current || !s || !r || !t) return;
    const ratio = (s.scrollHeight - s.clientHeight) / Math.max(1, r.clientHeight - t.clientHeight);
    s.scrollTop = drag.current.top + (e.clientY - drag.current.y) * ratio;
  };
  const end = () => {
    drag.current = null;
    thumb.current?.removeAttribute('data-drag');
  };

  return (
    <div className={cn('relative flex min-h-0 flex-1 flex-col', className)}>
      <div
        {...scrollerProps}
        ref={scroller}
        onScroll={(e) => {
          sync();
          scrollerProps.onScroll?.(e);
        }}
        className="scrollbar-none min-h-0 flex-auto overflow-y-auto overscroll-contain"
      >
        <div ref={content} className={contentClassName}>
          {children}
        </div>
      </div>
      <div ref={rail} className="print-rail" hidden aria-hidden>
        <div
          ref={thumb}
          className="print-thumb"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.setAttribute('data-drag', '');
            drag.current = { y: e.clientY, top: scroller.current?.scrollTop ?? 0 };
          }}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        />
      </div>
    </div>
  );
});
