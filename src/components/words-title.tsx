'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

/**
 * The WORDS letterpress row used as a section title. It prints itself on mount,
 * then keeps itself busy: every few seconds one block re-flips to a new colour,
 * and now and then the whole row does a little wave. Clicking a block squashes it
 * and flips it to the next colour with a tone. Idle motion stops when the tab is
 * hidden or the reader prefers reduced motion.
 *
 * Tap every block to green and the row wins: it jumps, throws a little confetti,
 * and stays green (taps and idle flips stop) until you leave the page.
 */

type Mark = 'correct' | 'present' | 'absent';

/** A fixed spray, so the burst looks the same every time (and renders the same on the server). */
const CONFETTI = Array.from({ length: 22 }, (_, k) => {
  const a = (k / 22) * Math.PI * 2 + (k % 3) * 0.3;
  const dist = 90 + ((k * 37) % 70);
  return {
    x: Math.round(Math.cos(a) * dist * 1.8),
    y: Math.round(Math.sin(a) * dist * 0.75 - 30),
    r: (k * 67) % 360,
    w: k % 4 === 0 ? 10 : 7,
    h: k % 4 === 0 ? 4 : 9,
    d: (k % 5) * 30,
    color: (['pink', 'cobalt', 'sun', 'kelly'] as const)[k % 4],
  };
});
const ORDER: Mark[] = ['correct', 'present', 'absent'];
const START: Mark[] = ['correct', 'absent', 'present', 'correct', 'correct'];

export function WordsTitle({
  word = 'words',
  className,
  tileClassName,
  as: Tag = 'h2',
  label = 'Play',
}: {
  word?: string;
  className?: string;
  tileClassName?: string;
  as?: 'h1' | 'h2' | 'h3';
  /** Accessible name; the tiles themselves are decorative. */
  label?: string;
}) {
  const letters = word.split('');
  const { playCue, playSound } = useSound();
  const [face, setFace] = useState<{ marks: Mark[]; from: (Mark | null)[]; flipping: boolean[] }>(() => ({
    marks: letters.map((_, i) => START[i % START.length]),
    from: letters.map(() => null), // null: the blank side, for the first print
    flipping: letters.map(() => true),
  }));
  const { marks, from, flipping } = face;
  /** Bumping a tile's counter remounts it so the flip replays. */
  const [flips, setFlips] = useState<number[]>(() => letters.map(() => 0));
  const [boing, setBoing] = useState<number[]>(() => letters.map(() => 0));
  const [wave, setWave] = useState(0);
  const [solved, setSolved] = useState(false);
  const [party, setParty] = useState(false); // the celebration has started
  const touched = useRef(0);

  const flip = useCallback((i: number, to?: Mark) => {
    const jump = 1 + Math.floor(Math.random() * 2);
    setFace((s) => {
      const mark = to ?? ORDER[(ORDER.indexOf(s.marks[i]) + jump) % 3];
      return {
        marks: s.marks.map((m, j) => (j === i ? mark : m)),
        from: s.from.map((m, j) => (j === i ? s.marks[i] : m)),
        flipping: s.flipping.map((on, j) => on || j === i),
      };
    });
    setFlips((f) => f.map((n, j) => (j === i ? n + 1 : n)));
  }, []);

  // Idle loop.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (solved) return;
    let step = 0;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      if (Date.now() - touched.current < 4000) return; // let a click breathe
      step += 1;
      if (step % 6 === 0) {
        setWave((w) => w + 1);
        return;
      }
      flip(Math.floor(Math.random() * letters.length));
    }, 2400);
    return () => window.clearInterval(id);
  }, [flip, letters.length, solved]);

  const onTap = useCallback(
    (i: number) => {
      if (solved) return;
      touched.current = Date.now();
      const to = ORDER[(ORDER.indexOf(marks[i]) + 1) % 3];
      flip(i, to);
      setBoing((b) => b.map((n, j) => (j === i ? n + 1 : n)));
      const allGreen = marks.every((m, j) => (j === i ? to : m) === 'correct');
      if (allGreen) {
        setSolved(true);
        // Let the last flip land, then celebrate.
        window.setTimeout(() => {
          setParty(true);
          setWave((w) => w + 1);
          playCue({ kind: 'reveal', marks: letters.map(() => 'correct' as const), staggerMs: 90, flipMs: 300 });
          playSound('win');
        }, 800);
      } else playCue({ kind: 'reveal', marks: [to], staggerMs: 0, flipMs: 520 });
    },
    [marks, flip, playCue, playSound, solved, letters]
  );

  return (
    <Tag className={cn('relative flex gap-1.5 sm:gap-2', party && 'words-solved', className)} aria-label={label}>
      {solved && <span className="sr-only" aria-live="polite">All green</span>}
      {party && (
        <span key={`c${wave}`} className="pointer-events-none absolute inset-0 z-10" aria-hidden>
          {CONFETTI.map((c, k) => (
            <span
              key={k}
              className="words-confetti absolute left-1/2 top-1/2 block rounded-[2px] border border-ink"
              style={
                {
                  width: c.w,
                  height: c.h,
                  background: `hsl(var(--${c.color}))`,
                  '--x': `${c.x}px`,
                  '--y': `${c.y}px`,
                  '--r': `${c.r}deg`,
                  animationDelay: `${c.d}ms`,
                } as CSSProperties
              }
            />
          ))}
        </span>
      )}
      {letters.map((ch, i) => (
        <span
          key={`w${i}-${wave}`}
          className={cn(
            'block min-w-0 flex-1',
            wave > 0 && (party ? 'animate-[tile-victory_760ms_cubic-bezier(.3,1.6,.5,1)_both]' : 'animate-[tile-hop_620ms_cubic-bezier(.3,1.6,.5,1)_both]')
          )}
          style={{ animationDelay: `${i * 90}ms` } as CSSProperties}
          aria-hidden
        >
          <button
            key={`b${i}-${boing[i]}`}
            type="button"
            tabIndex={-1}
            onClick={() => onTap(i)}
            disabled={solved}
            className={cn(
              'block w-full touch-manipulation',
              solved ? 'cursor-default' : 'cursor-pointer',
              boing[i] > 0 && 'animate-[tile-boing_520ms_cubic-bezier(.3,1.5,.5,1)_both]'
            )}
          >
            <span
              key={`t${i}-${flips[i]}`}
              className={cn('tile w-full', flipping[i] && 'words-flip', tileClassName)}
              data-state={marks[i]}
              // Once landed, drop the flip so a hop or wave doesn't replay it.
              onAnimationEnd={(e) => {
                if (e.animationName === 'words-flip') setFace((s) => ({ ...s, flipping: s.flipping.map((on, j) => on && j !== i) }));
              }}
              style={
                {
                  '--i': i,
                  '--d': flips[i] === 0 ? `${i * 140 + 200}ms` : '0ms',
                  '--from-bg': `hsl(var(--tile-${from[i] ?? 'blank'}))`,
                  '--from-fg': from[i] ? `hsl(var(--tile-${from[i]}-ink))` : 'hsl(var(--ink))',
                } as CSSProperties
              }
            >
              {ch}
            </span>
          </button>
        </span>
      ))}
    </Tag>
  );
}
