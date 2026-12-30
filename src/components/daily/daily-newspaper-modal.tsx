'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { toBlob } from 'html-to-image';
import { ArrowRight, Check, ChevronDown, Share2, X } from 'lucide-react';
import { useVisualViewport } from '@/hooks/use-visual-viewport';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import { useFirebase } from '@/components/firebase-provider';
import { useDailyStats } from '@/hooks/use-daily-stats';
import { useSound } from '@/components/sound-provider';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { getDailyEditionNumber } from '@/lib/daily-word';
import { cn } from '@/lib/utils';
import { DictionaryDefinition } from './dictionary-definition';

type DailyResultState = 'won' | 'lost' | null;

const REMINDER_KEY = 'daily_reminder_enabled';
/** Last edition that opened by itself, per reader, so it only happens once a day. */
const autoKey = (uid: string) => `wm-paper-auto-${uid}`;

/** Deckled top and bottom edges, fixed so the shared image matches the screen. */
const TORN = (() => {
  const pts: string[] = [];
  const n = 28;
  const jag = (i: number, seed: number) => ((Math.sin(i * 12.9898 + seed) * 43758.5453) % 1 + 1) % 1;
  for (let i = 0; i <= n; i++) pts.push(`${((i / n) * 100).toFixed(2)}% ${(jag(i, 1) * 7).toFixed(1)}px`);
  for (let i = n; i >= 0; i--) pts.push(`${((i / n) * 100).toFixed(2)}% calc(100% - ${(jag(i, 7) * 8).toFixed(1)}px)`);
  return `polygon(${pts.join(',')})`;
})();

/** Streak milestones, printed as a ladder under the streak number. */
const MILESTONES = [
  { at: 7, label: 'A week' },
  { at: 30, label: 'A month' },
  { at: 180, label: 'Half a year' },
  { at: 365, label: 'A year' },
];

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n.toLocaleString()}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function untilMidnightUtc() {
  const now = new Date();
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  const diff = Math.max(0, next.getTime() - now.getTime());
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff / 60_000) % 60);
  const s = Math.floor((diff / 1000) % 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DailyNewspaperModal({
  manualOpen,
  preventAutoOpen,
  onClose,
  resultState = null,
}: {
  manualOpen?: boolean;
  preventAutoOpen?: boolean;
  onClose?: () => void;
  resultState?: DailyResultState;
}) {
  const router = useRouter();
  const { user, profile } = useFirebase();
  const { isSolved, hasPlayedToday, dailyWord, streak, dailyDate, history, savedGuesses } = useDailyStats(profile);
  const { playSound } = useSound();

  const [isOpen, setIsOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** True while the paper is spinning in; the page doesn't scroll until it lands. */
  const [landing, setLanding] = useState(true);
  const [reminder, setReminder] = useState(true);
  const [timeLeft, setTimeLeft] = useState(untilMidnightUtc);
  const [solvers, setSolvers] = useState<number | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [shared, setShared] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const fitScale = useFitToScreen(fitRef, isOpen);
  // Size to the screen Safari actually shows, toolbars and all.
  useVisualViewport();
  const [defOpen, setDefOpen] = useState(false);
  useScrollLock(isOpen);

  const today = history?.[dailyDate];
  const result: DailyResultState = resultState ?? (hasPlayedToday ? (isSolved ? 'won' : 'lost') : null);
  const won = result === 'won';
  const solveRank = today?.solveRank ?? null;
  const tries = today?.guesses ?? null;
  const edition = getDailyEditionNumber();
  const dateline = new Date(`${dailyDate}T12:00:00Z`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  useEffect(() => {
    setReminder(localStorage.getItem(REMINDER_KEY) !== 'false');
  }, []);

  const show = useCallback(() => {
    setLeaving(false);
    setIsOpen(true);
    playSound('paper_open');
  }, [playSound]);

  useEffect(() => {
    if (manualOpen) show();
  }, [manualOpen, show]);

  // A new edition the reader hasn't finished opens by itself once, shortly after
  // sign-in. Waits for the profile so we know whether today was already played.
  const uid = profile?.uid ?? null;
  useEffect(() => {
    if (preventAutoOpen || !uid || hasPlayedToday) return;
    if (localStorage.getItem(REMINDER_KEY) === 'false') return;
    if (localStorage.getItem(autoKey(uid)) === dailyDate) return;
    const id = window.setTimeout(() => {
      if (document.hidden) return;
      localStorage.setItem(autoKey(uid), dailyDate);
      show();
    }, 1400);
    return () => window.clearTimeout(id);
  }, [uid, hasPlayedToday, preventAutoOpen, dailyDate, show]);

  // The countdown only ticks while the paper is open.
  useEffect(() => {
    if (!isOpen) return;
    setTimeLeft(untilMidnightUtc());
    const id = window.setInterval(() => setTimeLeft(untilMidnightUtc()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetch(`/api/stats/daily-solvers?date=${encodeURIComponent(dailyDate)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.count === 'number') setSolvers(data.count);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, dailyDate, result, solveRank]);

  // Re-arm the spin for the next time it opens.
  useEffect(() => {
    if (!isOpen) setLanding(true);
  }, [isOpen]);

  const close = () => {
    if (leaving) return;
    playSound('paper_close');
    localStorage.setItem(REMINDER_KEY, reminder ? 'true' : 'false');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setLeaving(true);
    window.setTimeout(
      () => {
        setIsOpen(false);
        setLeaving(false);
        onClose?.();
      },
      reduce ? 0 : 380
    );
  };

  const play = () => {
    playSound('pop_tap');
    localStorage.setItem(REMINDER_KEY, reminder ? 'true' : 'false');
    setIsOpen(false);
    onClose?.();
    router.push('/daily');
  };

  const share = async () => {
    if (isSharing || !paperRef.current) return;
    playSound('pop_tap');
    setIsSharing(true);
    const name = (profile?.username || user?.displayName || 'player').replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
    const filename = `wordmates-${name}-${dailyDate}.png`;
    try {
      const shareOptions = {
        cacheBust: true,
        pixelRatio: 3,
        backgroundColor: '#f4ebd7',
        style: {
          clipPath: 'none',
          backgroundColor: '#f4ebd7',
          color: '#192038',
        },
        filter: (node: HTMLElement) => {
          if (!(node instanceof HTMLElement)) return true;
          if (node.dataset.shareHide === 'true') return false;
          if (node.dataset.shareHideCollapsed === 'true' && window.innerWidth < 640) return false;
          return true;
        },
      };
      const blob = await toBlob(paperRef.current, shareOptions);
      if (!blob) throw new Error('Could not print the image');
      const file = new File([blob], filename, { type: 'image/png' });
      if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: `WordMates Daily No. ${edition}`, text: `${window.location.origin}/daily`, files: [file] });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        toast({ title: 'Image saved' });
      }
      setShared(true);
      window.setTimeout(() => setShared(false), 2000);
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        toast({ variant: 'destructive', title: 'Couldn’t share', description: 'Try again.' });
      }
    } finally {
      setIsSharing(false);
    }
  };

  const nextMilestone = MILESTONES.find((m) => streak < m.at) ?? null;
  const displayedSolvers =
    solvers != null || solveRank != null || won
      ? Math.max(solvers ?? 0, solveRank ?? 0, won ? 1 : 0)
      : null;

  const inProgress = !result && Boolean(savedGuesses?.length);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogContent
        className={cn(
          // Full-screen layer: no centring transform (keeps text on whole pixels) and no clipping box,
          // so the spin can overshoot freely. Scrolling switches on only after the paper lands.
          'block h-[var(--app-h,100dvh)] max-h-none w-screen max-w-none translate-x-0 translate-y-0 rounded-none border-0 bg-transparent p-0 shadow-none',
          'left-0 top-[var(--app-top,0px)] data-[state=closed]:animate-none data-[state=open]:animate-none [&>button:last-child]:hidden',
          'overscroll-none',
          // Only scrolls when even the shrunk paper can't fit (very short screens).
          landing || leaving || fitScale.fits ? 'overflow-hidden' : 'overflow-y-auto'
        )}
      >
        <PaperBeams leaving={leaving} />
        <div
          className="relative flex min-h-full items-center justify-center px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-[max(env(safe-area-inset-top),0.75rem)] sm:py-10"
          onClick={(e) => e.target === e.currentTarget && close()}
        >
        <div
          ref={fitRef}
          className="w-full max-w-md origin-center"
          style={fitScale.scale < 1 ? { transform: `scale(${fitScale.scale})`, marginBlock: `${fitScale.margin}px` } : undefined}
        >
        <div
          className={cn('relative w-full max-w-md', leaving ? 'paper-out' : landing && 'paper-in')}
          onAnimationEnd={(e) => e.target === e.currentTarget && !leaving && setLanding(false)}
        >
          <button
            type="button"
            onClick={close}
            className="absolute right-3 top-4 z-20 grid h-9 w-9 place-items-center rounded-full border-2 border-[hsl(228_38%_16%)] bg-[hsl(42_56%_92%)] text-[hsl(228_38%_16%)] shadow-[2px_2px_0_hsl(228_38%_16%)] transition-transform hover:rotate-90 active:translate-x-px active:translate-y-px active:shadow-none"
            aria-label="Close"
          >
            <X className="h-4 w-4" strokeWidth={2.75} />
          </button>
          {/* The printable page */}
          <div className="relative">
          <div className="paper-under" style={{ clipPath: TORN }} aria-hidden />
          <div ref={paperRef} className="paper-vintage relative px-5 pb-6 pt-6 sm:px-6" style={{ clipPath: TORN }}>
            <div className="rule-thick" />
            <div className="flex items-center justify-between gap-2 py-1.5 pr-11 text-[0.7rem] font-bold uppercase tracking-[0.1em] text-ink-soft">
              <span className="font-display text-xs font-black italic normal-case tracking-normal text-ink">No. {edition}</span>
              <span className="rounded-full border border-ink/30 bg-sun/45 px-2 py-0.5 text-[0.58rem] font-black tracking-[0.12em] text-ink">
                Today only
              </span>
              <span>{dateline}</span>
            </div>
            <DialogTitle className="masthead ink-bleed text-center font-masthead text-[clamp(2.6rem,12vw,3.4rem)] font-normal">
              The Daily Word
            </DialogTitle>
            <div className="rule-double mt-2" />

            {result ? (
              <>
                <div className="relative">
                  <h2
                    className="ink-bleed mt-5 pr-28 font-display text-[2rem] font-extrabold leading-[1.05] animate-press-in sm:text-[2.2rem]"
                    style={{ '--d': '620ms' } as CSSProperties}
                  >
                    {won ? (tries ? `Solved in ${tries}/6` : 'Solved') : 'Missed'}
                  </h2>
                  <span
                    className={cn(
                      'ink-stamp absolute right-0 top-0 rounded-md border-[3px] px-2 py-0.5 font-display text-lg font-black',
                      won ? 'border-kelly text-kelly' : 'border-tomato text-tomato'
                    )}
                    style={{ '--d': '1500ms' } as CSSProperties}
                    aria-hidden
                  >
                    {won ? 'SOLVED' : 'MISSED'}
                  </span>
                </div>
                <DialogDescription className="mt-2 text-[0.95rem] text-ink-soft">
                  {won ? (solveRank ? `${ordinal(solveRank)} to solve today` : '') : 'Streak reset'}
                </DialogDescription>

                <div className="mt-5 flex justify-center gap-1.5" aria-label={`Today's word: ${dailyWord}`}>
                  {dailyWord.split('').map((ch, i) => (
                    <div
                      key={i}
                      className="tile w-12 text-2xl"
                      data-state={won ? 'correct' : 'absent'}
                      data-reveal="true"
                      data-win={won ? 'true' : undefined}
                      style={{ '--d': `${820 + i * 120}ms`, '--hop': '560ms' } as CSSProperties}
                    >
                      {ch}
                    </div>
                  ))}
                </div>

                <div className="mt-6 grid grid-cols-2 divide-x divide-ink/25 border-y-2 border-ink py-3 text-center">
                  <div className="animate-press-in" style={{ '--d': '1200ms' } as CSSProperties}>
                    <p className="numeral ink-bleed text-4xl font-extrabold leading-none">{streak}</p>
                    <p className="mt-1 text-sm text-ink-soft">day streak</p>
                  </div>
                  <div className="animate-press-in" style={{ '--d': '1300ms' } as CSSProperties}>
                    <p className="numeral ink-bleed text-4xl font-extrabold leading-none">{displayedSolvers != null ? displayedSolvers.toLocaleString() : '—'}</p>
                    <p className="mt-1 text-sm text-ink-soft">solved today</p>
                  </div>
                </div>

                {/* Streak ladder */}
                <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Streak milestones">
                  {MILESTONES.map((m, i) => {
                    const reached = streak >= m.at;
                    return (
                      <li
                        key={m.at}
                        className={cn(
                          'rounded-md border-2 px-1 py-1.5 text-center animate-press-in',
                          reached ? 'border-ink bg-sun text-on-sun shadow-[2px_2px_0_var(--shadow-ink)]' : 'border-dashed border-ink/35 text-ink-soft'
                        )}
                        style={{ '--d': `${1400 + i * 80}ms`, '--tilt': `${i % 2 ? 1.5 : -1.5}deg` } as CSSProperties}
                      >
                        <span className="numeral block text-base font-bold leading-none">{m.at}</span>
                        <span className="block text-[0.68rem] leading-tight">{m.label}</span>
                      </li>
                    );
                  })}
                </ol>
                {nextMilestone && (
                  <p className="mt-2 text-center font-display text-sm italic text-ink-soft">{nextMilestone.at - streak} to go</p>
                )}

                {/* Phones: the definition folds away so the share ticket stays on screen */}
                <div
                  data-share-hide-collapsed={defOpen ? undefined : 'true'}
                  className="mt-5 border-t border-ink/25 pt-3 sm:pt-4"
                >
                  <button
                    type="button"
                    data-share-hide="true"
                    onClick={() => setDefOpen((o) => !o)}
                    aria-expanded={defOpen}
                    className="flex w-full items-center justify-between font-display text-sm font-bold italic sm:hidden"
                  >
                    What “{dailyWord}” means <ChevronDown className={cn('h-4 w-4 transition-transform', defOpen && 'rotate-180')} />
                  </button>
                  <div className={cn(defOpen ? 'mt-2 block' : 'hidden', 'sm:mt-0 sm:block')}>
                    <DictionaryDefinition word={dailyWord} isWinState={won} />
                  </div>
                </div>
                <p className="mt-4 text-center text-[0.7rem] text-ink-soft">WordMates, @{profile?.username || user?.displayName || 'reader'}</p>
              </>
            ) : (
              <div className="text-center">
                <p className="mt-4 text-[0.65rem] font-black uppercase tracking-[0.18em] text-pink">
                  {inProgress ? 'Edition in progress' : 'Limited Daily Print'}
                </p>
                <h2
                  className="ink-bleed mt-1.5 font-display text-[2.05rem] font-extrabold leading-[1.04] animate-press-in"
                  style={{ '--d': '620ms' } as CSSProperties}
                >
                  {inProgress ? `${savedGuesses!.length} of 6 tries used` : 'Today’s Word Awaits'}
                </h2>
                <DialogDescription className="mx-auto mt-1.5 max-w-[19rem] font-display text-[0.9rem] italic text-ink-soft">
                  {streak > 0
                    ? `${streak}-day print streak on the line · shared worldwide`
                    : 'One shared five-letter word for every reader — disappears at midnight.'}
                </DialogDescription>
                <div className="mt-5 flex justify-center gap-2" aria-hidden>
                  {['✦', '·', '?', '·', '✦'].map((glyph, i) => (
                    <div
                      key={i}
                      className="ink-stamp"
                      style={{ '--d': `${780 + i * 95}ms`, transform: 'none' } as CSSProperties}
                    >
                      <div
                        className={cn(
                          'tile w-11 text-xl',
                          i === 2
                            ? '!border-ink !bg-sun !text-on-sun shadow-[2px_2px_0_var(--shadow-ink)]'
                            : 'opacity-90'
                        )}
                        data-filled="true"
                      >
                        {glyph}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 border-t border-dashed border-ink/25 pt-2.5 text-[0.66rem] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                  5 letters · 6 tries · 1 edition per day
                </p>
              </div>
            )}
          </div>

          </div>

          {/* Controls (not part of the shared image) */}
          <div className="relative -mt-1">
          <div className="paper-under" style={{ clipPath: TORN }} aria-hidden />
          <div className="paper-vintage relative space-y-3 border-t-2 border-dashed border-ink/40 px-5 pb-5 pt-4 sm:px-6" style={{ clipPath: TORN }}>
            {result ? (
              <button type="button" onClick={() => void share()} disabled={isSharing} className="btn-press h-12 w-full bg-pink text-on-pink [--press:4px]">
                {shared ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                {isSharing ? 'Preparing…' : shared ? 'Shared' : 'Share'}
              </button>
            ) : (
              <button type="button" onClick={play} className="btn-press h-12 w-full bg-pink text-on-pink [--press:4px]">
                {inProgress ? 'Continue edition' : `Unseal No. ${edition}`} <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-ink-soft">
                Next word in <span className="numeral font-bold text-ink">{timeLeft}</span>
              </span>
              <label className="flex items-center gap-2 font-medium">
                Open daily
                <Switch checked={reminder} onCheckedChange={setReminder} aria-label="Open the paper automatically when there is a new word" />
              </label>
            </div>
          </div>
          </div>
        </div>
        </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Cartoon sunburst behind the paper: two wheels of cream and yellow wedges circling opposite ways. */
function PaperBeams({ leaving }: { leaving: boolean }) {
  return (
    <div className={cn('paper-beams pointer-events-none fixed inset-0 overflow-hidden', leaving && 'paper-beams-out')} aria-hidden>
      <div className="paper-beams-wheel" />
      <div className="paper-beams-wheel paper-beams-wheel-back" />
    </div>
  );
}

/**
 * Shrinks the paper to fit the screen height on phones instead of making the
 * reader scroll. Never below 0.6: past that it scrolls instead of getting tiny.
 */
function useFitToScreen(ref: React.RefObject<HTMLDivElement | null>, open: boolean) {
  const [fit, setFit] = useState({ scale: 1, margin: 0, fits: true });
  useLayoutEffect(() => {
    if (!open) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = ref.current;
        if (!el) return;
        const h = el.offsetHeight; // unscaled layout height
        // Room left after the wrapper's own padding (py-3 on phones, py-10 on wider screens).
        const parent = el.parentElement;
        const cs = parent ? getComputedStyle(parent) : null;
        const pad = cs ? parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) : 24;
        const avail = (window.visualViewport?.height ?? window.innerHeight) - pad - 4;
        const raw = h > 0 ? avail / h : 1;
        const scale = Math.max(0.6, Math.min(1, raw));
        // Scaling doesn't change layout size, so pull the box in by what it lost.
        setFit({ scale, margin: scale < 1 ? (-(h * (1 - scale)) / 2) : 0, fits: raw >= 0.6 });
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (ref.current) ro.observe(ref.current);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [open, ref]);
  return fit;
}
