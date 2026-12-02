'use client';

import { useLayoutEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { ArrowLeft, Eye } from 'lucide-react';

import { cn } from '@/lib/utils';
import { InlineDock } from '@/components/dock/corner-dock';

/**
 * One banner for every game screen: back button + masthead title, then a strip
 * with the mode stamp (which also carries details like word length), the round
 * and the clock, then who is seated and whether each of them has the page open.
 */

export interface BannerPlayer {
  id: string;
  /** Rendered name (a PlayerName link, "You", a bot name). */
  name: ReactNode;
  /** True = has the game open now, false = seated but away, undefined = unknown (no dot). */
  here?: boolean;
  /** Their turn right now. */
  active?: boolean;
  score?: number;
  /** Per-player clock, already formatted. */
  clock?: string | null;
}

export function GameBanner({
  title,
  onBack,
  mode,
  round,
  clock,
  clockUrgent,
  players,
  watching = 0,
  extra,
  children,
  className,
}: {
  title: ReactNode;
  onBack: () => void;
  /** e.g. { icon: Swords, label: 'Versus', detail: '6 letters' } */
  mode?: { icon?: ComponentType<{ className?: string }>; label: string; detail?: string | null };
  round?: { current: number; total: number } | null;
  /** Round/match clock, already formatted. */
  clock?: string | null;
  clockUrgent?: boolean;
  players?: BannerPlayer[];
  /** People watching who are not seated. */
  watching?: number;
  /** Right side of the strip, after round and clock (e.g. a results link). */
  extra?: ReactNode;
  /** Rows under the banner (progress bars, warnings). */
  children?: ReactNode;
  className?: string;
}) {
  const ModeIcon = mode?.icon;
  const titleRef = useFitText<HTMLHeadingElement>(title);
  const showStrip = Boolean(mode || round || clock || extra);
  const showPlayers = Boolean(players && players.length > 0);

  return (
    <header
      className={cn(
        // Pinned to the top while the page scrolls, painted edge to edge behind
        // the padded column so nothing shows through at the sides.
        'sticky top-0 z-30 shrink-0 bg-paper/95 px-3 pt-[max(env(safe-area-inset-top),0.6rem)] backdrop-blur-md',
        'shadow-[0_0_0_100vmax_hsl(var(--paper)/0.95)] [clip-path:inset(0_-100vmax)]',
        className
      )}
    >
      <div className="flex h-10 items-center gap-1.5">
        <button
          type="button"
          onClick={onBack}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-ink hover:bg-ink/[0.06] active:bg-ink/10"
          aria-label="Back to front page"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 ref={titleRef} className="masthead min-w-0 flex-1 overflow-hidden whitespace-nowrap pb-0.5 pt-1 text-[1.95rem] leading-none sm:text-[2.2rem]">
          {title}
        </h1>
        <InlineDock className="shrink-0" />
      </div>
      <div className="h-2" />
      <div className="rule-double" />

      {showStrip && (
        <div className="flex min-h-[2.6rem] items-center gap-2 pb-1.5 pl-1 pt-3">
          {mode && (
            <span className="stamp min-w-0 shrink truncate text-[0.8rem] text-pink">
              {ModeIcon && <ModeIcon className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate">
                {mode.label}
                {mode.detail && <span className="font-body font-semibold text-ink-soft"> · {mode.detail}</span>}
              </span>
            </span>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-2 text-sm">
            {round && round.total > 1 && (
              <span className="font-display italic text-ink-soft">
                Round <span className="numeral not-italic text-ink">{round.current}</span> of {round.total}
              </span>
            )}
            {clock && (
              <span
                className={cn(
                  'numeral rounded px-1.5 py-0.5 text-sm tabular-nums',
                  clockUrgent ? 'bg-tomato text-on-tomato animate-bump' : 'bg-ink text-paper'
                )}
              >
                {clock}
              </span>
            )}
            {extra}
          </div>
        </div>
      )}

      {showPlayers && (
        <div className="scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-2 pt-1">
          {players!.map((p) => (
            <span
              key={p.id}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-md border-[1.5px] px-2 py-1 text-sm font-semibold transition-colors',
                p.active ? 'on-accent border-ink bg-sun text-on-sun shadow-print-sm' : 'border-ink/25 text-ink-soft'
              )}
            >
              {p.here !== undefined && (
                <span
                  className={cn('h-2 w-2 shrink-0 rounded-full', p.here ? 'bg-kelly' : 'border-[1.5px] border-current bg-transparent opacity-60')}
                  title={p.here ? 'Has the game open' : 'Away'}
                  aria-label={p.here ? 'online' : 'away'}
                />
              )}
              <span className="max-w-[7.5rem] truncate">{p.name}</span>
              {p.score !== undefined && <span className="numeral text-base leading-none">{p.score}</span>}
              {p.clock && <span className="numeral text-xs opacity-80">{p.clock}</span>}
            </span>
          ))}
          {watching > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 pl-1 text-sm text-ink-soft" title="Watching">
              <Eye className="h-3.5 w-3.5" /> {watching} watching
            </span>
          )}
        </div>
      )}

      {children}
    </header>
  );
}

/** Shrinks a one-line heading until it fits its box (down to 60%), instead of cutting it off. */
function useFitText<T extends HTMLElement>(dep: unknown) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = '';
      const base = parseFloat(getComputedStyle(el).fontSize);
      if (el.scrollWidth > el.clientWidth + 1) {
        const size = Math.max(base * 0.6, (base * el.clientWidth) / el.scrollWidth - 0.5);
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, [dep]);
  return ref;
}
