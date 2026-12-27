'use client';

import { useLayoutEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { ArrowLeft, Bot, Eye, Handshake, Swords } from 'lucide-react';

import { cn } from '@/lib/utils';
import { InlineDock } from '@/components/dock/corner-dock';
import { ProfileFrame } from '@/components/profile-frame';
import { Banner } from '@/components/cosmetics/looks';
import { useLooks } from '@/components/cosmetics/use-looks';

/**
 * One header for every game screen, and the only place that says who is
 * playing and how:
 *   1. back, game title, dock
 *   2. one quiet line: mode (solo only), letters, round, watchers … clock
 *   3. two players: a face-off strip (banners, full names, swords between);
 *      more than two: a row of chips
 * Screens below it must not repeat any of this.
 */

export interface BannerPlayer {
  id: string;
  /** Rendered name (a PlayerName link, a bot name). Use the full name, not "You". */
  name: ReactNode;
  /** Plain name, for the avatar initials. */
  label?: string;
  /** Real account id: loads their frame and banner. */
  uid?: string | null;
  bot?: boolean;
  /** An empty seat (invite not taken yet). */
  pending?: boolean;
  /** True = has the game open now, false = seated but away, undefined = unknown (no dot). */
  here?: boolean;
  /** True = actively viewing this tab; false (when here is true) = switched tabs/apps. */
  focused?: boolean;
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
  together = false,
  watching = 0,
  extra,
  children,
  className,
}: {
  title: ReactNode;
  onBack: () => void;
  /** e.g. { icon: Crown, label: 'Solo', detail: '5 letters' }. The label is dropped when the face-off strip already says it. */
  mode?: { icon?: ComponentType<{ className?: string }>; label: string; detail?: string | null };
  round?: { current: number; total: number } | null;
  /** Round/match clock, already formatted. */
  clock?: string | null;
  clockUrgent?: boolean;
  players?: BannerPlayer[];
  /** Co-op: a handshake between the two seats instead of swords. */
  together?: boolean;
  /** People watching who are not seated. */
  watching?: number;
  /** Right side of the meta line, after the clock (e.g. a copy-link button). */
  extra?: ReactNode;
  /** Rows under the banner (progress bars, warnings). */
  children?: ReactNode;
  className?: string;
}) {
  const titleRef = useFitText<HTMLHeadingElement>(title);
  const seats = players ?? [];
  const duel = seats.length === 2;
  const ModeIcon = mode?.icon;
  const showLabel = Boolean(mode && !duel);
  const bits: ReactNode[] = [];
  if (mode?.detail) bits.push(mode.detail);
  if (round && round.total > 1) bits.push(`Round ${round.current} of ${round.total}`);
  if (watching > 0)
    bits.push(
      <span className="inline-flex items-center gap-1" title="Watching">
        <Eye className="h-3.5 w-3.5" /> {watching}
      </span>
    );
  const showMeta = showLabel || bits.length > 0 || Boolean(clock || extra);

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

      {showMeta && (
        <div className="flex min-h-[2rem] items-center gap-2 pl-1 pt-1.5 text-[0.85rem] text-ink-soft">
          <p className="flex min-w-0 flex-1 items-center gap-1.5 truncate">
            {showLabel && (
              <span className="inline-flex shrink-0 items-center gap-1 font-display font-bold text-pink">
                {ModeIcon && <ModeIcon className="h-3.5 w-3.5" />}
                {mode!.label}
              </span>
            )}
            {bits.map((b, i) => (
              <span key={i} className="inline-flex min-w-0 shrink-0 items-center gap-1.5">
                {(i > 0 || showLabel) && <span aria-hidden className="text-ink/30">·</span>}
                <span className="truncate font-semibold">{b}</span>
              </span>
            ))}
          </p>
          {clock && (
            <span
              className={cn(
                'numeral shrink-0 rounded px-1.5 py-0.5 text-sm tabular-nums',
                clockUrgent ? 'bg-tomato text-on-tomato animate-bump' : 'bg-ink text-paper'
              )}
            >
              {clock}
            </span>
          )}
          {extra}
        </div>
      )}

      {duel ? (
        <FaceOff a={seats[0]} b={seats[1]} together={together} />
      ) : (
        seats.length > 0 && (
          <div className="scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-2 pt-1">
            {seats.map((p) => (
              <span
                key={p.id}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-md border-[1.5px] px-2 py-1 text-sm font-semibold transition-colors',
                  p.active ? 'on-accent border-ink bg-sun text-on-sun shadow-print-sm' : 'border-ink/25 text-ink-soft'
                )}
              >
                {p.here !== undefined && (
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      p.here
                        ? p.focused === false
                          ? 'bg-sun'
                          : 'bg-kelly'
                        : 'border-[1.5px] border-current bg-transparent opacity-60'
                    )}
                    title={
                      p.here
                        ? p.focused === false
                          ? 'Switched tabs'
                          : 'Has the game open'
                        : 'Offline'
                    }
                    aria-label={p.here ? (p.focused === false ? 'tabbed out' : 'online') : 'offline'}
                  />
                )}
                <span className="max-w-[7.5rem] truncate">{p.name}</span>
                {p.score !== undefined && <span className="numeral text-base leading-none">{p.score}</span>}
                {p.clock && <span className="numeral text-xs opacity-80">{p.clock}</span>}
              </span>
            ))}
          </div>
        )
      )}
      {!duel && seats.length === 0 && showMeta && <div className="h-1.5" />}

      {children}
    </header>
  );
}

/** Two seats on their own banners, an emblem stamped across the seam. */
function FaceOff({ a, b, together }: { a: BannerPlayer; b: BannerPlayer; together: boolean }) {
  const Emblem = together ? Handshake : Swords;
  return (
    <div className="relative grid grid-cols-2 gap-2 pb-2.5 pt-1.5" aria-label={together ? 'Teammates' : 'Versus'}>
      <Seat p={a} side="left" />
      <Seat p={b} side="right" />
      <span className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-[calc(50%-0.2rem)]" aria-hidden>
        <span
          className={cn(
            'grid h-10 w-10 place-items-center rounded-full border-2 border-ink shadow-print-sm animate-stamp-in',
            together ? 'bg-kelly text-on-kelly' : 'bg-pink text-on-pink'
          )}
        >
          <Emblem className="h-5 w-5" strokeWidth={2.5} />
        </span>
      </span>
    </div>
  );
}

function Seat({ p, side }: { p: BannerPlayer; side: 'left' | 'right' }) {
  const looks = useLooks(p.bot || p.pending ? null : p.uid);
  const nameRef = useFitText<HTMLSpanElement>(p.label ?? (typeof p.name === 'string' ? p.name : p.id), { minPx: 10.5 });
  const right = side === 'right';
  const awayLabel = !p.pending && p.here === false ? 'Offline' : !p.pending && p.here === true && p.focused === false ? 'Tabbed out' : null;
  const sub = p.clock ?? awayLabel;
  return (
    <div
      className={cn(
        'relative min-w-0 overflow-hidden rounded-lg border-2 bg-card transition-transform duration-200',
        p.pending ? 'border-dashed border-ink/40' : 'border-ink shadow-print-sm',
        p.active && '-translate-y-0.5 ring-2 ring-pink ring-offset-2 ring-offset-paper'
      )}
    >
      {!p.pending && (
        <span aria-hidden className="absolute inset-0">
          <Banner banner={looks?.banner} colors={looks?.bannerColors} className="h-full w-full" />
        </span>
      )}
      {/* Fade the banner out under the name so any banner stays readable. */}
      <span
        aria-hidden
        className={cn('absolute inset-0', right ? 'bg-gradient-to-l' : 'bg-gradient-to-r', 'from-card/95 from-48% via-card/88 via-72% to-card/35')}
      />
      <div className={cn('relative flex h-[3.35rem] items-center gap-2 px-2', right ? 'flex-row-reverse pl-6 text-right' : 'pr-6')}>
        {p.bot ? (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-ink bg-cobalt text-on-cobalt">
            <Bot className="h-5 w-5" />
          </span>
        ) : p.pending ? (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-dashed border-ink/40 font-display text-lg text-ink-soft">?</span>
        ) : (
          <ProfileFrame uid={p.uid} name={p.label} frame={looks?.frame} colors={looks?.frameColors} size={36} tone={right ? 'cobalt' : 'pink'} online={p.here} />
        )}
        <div className={cn('flex min-w-0 flex-1 flex-col', right ? 'items-end' : 'items-start')}>
          <span
            ref={nameRef}
            className={cn(
              'block w-full truncate leading-tight drop-shadow-[0_1px_1px_hsl(var(--paper)/0.65)]',
              p.pending ? 'text-sm font-semibold text-ink-soft' : 'font-display text-[0.95rem] font-extrabold'
            )}
          >
            {p.name}
          </span>
          {(sub || p.score !== undefined) && (
            <span className={cn('mt-0.5 flex items-center gap-1.5 text-[0.7rem] font-semibold leading-none text-ink-soft drop-shadow-[0_1px_1px_hsl(var(--paper)/0.65)]', right && 'flex-row-reverse')}>
              {p.score !== undefined && (
                <span className="numeral grid h-[1.15rem] min-w-[1.15rem] place-items-center rounded bg-ink px-1 text-[0.8rem] font-black text-paper" aria-label={`Score ${p.score}`}>
                  {p.score}
                </span>
              )}
              {sub && <span className="numeral">{sub}</span>}
            </span>
          )}
        </div>
      </div>
      {p.active && <span className="sr-only">Their turn</span>}
    </div>
  );
}

/** Shrinks a one-line heading or name until it fits its box (down to minScale/minPx); anything still longer truncates cleanly. */
function useFitText<T extends HTMLElement>(dep: unknown, opts?: { minScale?: number; minPx?: number }) {
  const ref = useRef<T>(null);
  const minScale = opts?.minScale ?? 0.6;
  const minPx = opts?.minPx;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = '';
      const base = parseFloat(getComputedStyle(el).fontSize);
      const inner = el.querySelector<HTMLElement>('button');
      const needed = Math.max(el.scrollWidth, inner?.scrollWidth ?? 0);
      const avail = el.clientWidth;
      if (avail > 0 && needed > avail + 1) {
        const floor = minPx != null ? Math.min(base, minPx) : base * minScale;
        const size = Math.max(floor, (base * avail) / needed - 0.5);
        el.style.fontSize = `${size}px`;
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, [dep, minScale, minPx]);
  return ref;
}
