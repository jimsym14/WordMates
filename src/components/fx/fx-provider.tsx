'use client';

import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

import { Coins, Gift, Heart, Sparkles, Trophy } from 'lucide-react';

import { Banner } from '@/components/cosmetics/looks';
import { ProfileFrame } from '@/components/profile-frame';
import { useSound, type FxMode } from '@/components/sound-provider';
import { CATALOG_BY_ID, type Slot } from '@/lib/rewards/catalog';
import { PACK_BY_ID } from '@/lib/rewards/packs';
import { cn } from '@/lib/utils';
import { useScrollLock } from '@/hooks/use-scroll-lock';

/**
 * Full-screen SVG moments: match openings, round results, game results, speed combos
 * and reward drops. Each one plays its matching synth cue, so sight and sound start
 * on the same frame. Tap anywhere to skip. `fire` resolves when the moment is over,
 * so callers can chain the result sheet after it.
 */

export type Outcome = 'win' | 'loss' | 'draw';

export type FxEffect =
  | { kind: 'round'; outcome: Outcome; mode: FxMode; title: string; detail?: string; intensity?: number }
  | { kind: 'game'; recapKey?: string; outcome: Outcome; mode: FxMode; title: string; detail?: string }
  | {
      kind: 'opening';
      mode: FxMode;
      left: { name: string; detail?: string };
      right?: { name: string; detail?: string };
      title?: string;
    }
  | { kind: 'combo'; level: number; label: string }
  | { kind: 'reward'; xp: number; coins: number; level?: number; unlocked?: string[]; achieved?: string[] }
  | {
      kind: 'packUnlock';
      packId: string;
      packName: string;
      tagline?: string;
      fromName?: string;
      note?: string;
      itemCount?: number;
    };

type Active = FxEffect & { id: number; resolve: () => void };

interface FxContextValue {
  fire: (effect: FxEffect) => Promise<void>;
  clear: () => void;
}

const FxContext = createContext<FxContextValue | null>(null);

/** Mode palette (CSS colour strings). */
export const MODE_INK: Record<FxMode, { main: string; alt: string; glow: string }> = {
  solo: { main: 'hsl(var(--pink))', alt: 'hsl(var(--sun))', glow: 'hsl(var(--pink))' },
  daily: { main: 'hsl(var(--sun))', alt: 'hsl(var(--tomato))', glow: 'hsl(var(--sun))' },
  coop: { main: 'hsl(var(--kelly))', alt: 'hsl(var(--sun))', glow: 'hsl(var(--kelly))' },
  pvp: { main: 'hsl(var(--cobalt))', alt: 'hsl(var(--pink))', glow: 'hsl(var(--cobalt))' },
  ranked: { main: 'hsl(var(--sun))', alt: 'hsl(var(--cobalt))', glow: 'hsl(var(--sun))' },
  speed: { main: 'hsl(var(--tomato))', alt: 'hsl(var(--sun))', glow: 'hsl(var(--sun))' },
};

const DURATION: Record<FxEffect['kind'], number> = {
  round: 1500,
  game: 2900,
  opening: 2500,
  combo: 900,
  reward: 3800,
  packUnlock: 4800,
};

const routineReward = (effect: FxEffect) =>
  effect.kind === 'reward' && !effect.level && !effect.achieved?.length && !effect.unlocked?.length;

// Opening a completed game from chat should go straight to the recap.
const seenRecaps = new Set<string>();
export function markRecapSeen(key: string) {
  seenRecaps.add(key);
  if (seenRecaps.size > 200) seenRecaps.delete(seenRecaps.values().next().value!);
}

const durationOf = (e: FxEffect) => {
  if (routineReward(e)) return 2000;
  if (e.kind === 'round' && e.outcome !== 'win') return 1250;
  if (e.kind === 'game' && e.outcome === 'loss') return 2400;
  if (e.kind === 'reward') {
    const extras =
      (e.level ? 900 : 0) +
      (e.achieved?.length ? 650 + e.achieved.length * 220 : 0) +
      (e.unlocked?.length ? 650 + e.unlocked.length * 220 : 0);
    return Math.min(6400, DURATION.reward + extras);
  }
  return DURATION[e.kind];
};

/** Deterministic pseudo-random, so renders are stable. */
const rnd = (i: number, n: number) => {
  const x = Math.sin((i + 1) * 9301 + n * 49297) * 233280;
  return x - Math.floor(x);
};

const starPoints = (spikes: number, outer: number, inner: number, cx = 200, cy = 200) =>
  Array.from({ length: spikes * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI * i) / spikes - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

const anim = (name: string, ms: number, delay = 0, ease = 'cubic-bezier(.2,.9,.3,1.15)', extra: CSSProperties = {}) =>
  ({ animation: `${name} ${ms}ms ${ease} ${delay}ms both`, ...extra }) as CSSProperties;

export function FxProvider({ children }: { children: ReactNode }) {
  const { playCue } = useSound();
  const [active, setActive] = useState<Active | null>(null);
  const [leaving, setLeaving] = useState(false);
  const idRef = useRef(0);
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const finish = useCallback(() => {
    clearTimers();
    setLeaving(true);
    const t = window.setTimeout(() => {
      setActive((cur) => {
        cur?.resolve();
        return null;
      });
      setLeaving(false);
    }, 220);
    timers.current.push(t);
  }, []);

  const fire = useCallback(
    (effect: FxEffect) =>
      new Promise<void>((resolve) => {
        if (effect.kind === 'game' && effect.recapKey) {
          if (seenRecaps.has(effect.recapKey)) return resolve();
          markRecapSeen(effect.recapKey);
        }
        clearTimers();
        setActive((prev) => {
          prev?.resolve();
          return { ...effect, id: ++idRef.current, resolve } as Active;
        });
        setLeaving(false);

        switch (effect.kind) {
          case 'round':
            playCue(
              effect.outcome === 'win'
                ? { kind: 'roundWin', mode: effect.mode, intensity: effect.intensity }
                : effect.outcome === 'loss'
                  ? { kind: 'roundLoss', mode: effect.mode }
                  : { kind: 'roundDraw' }
            );
            break;
          case 'game':
            playCue(
              effect.outcome === 'win'
                ? { kind: 'gameWin', mode: effect.mode }
                : effect.outcome === 'loss'
                  ? { kind: 'gameLoss', mode: effect.mode }
                  : { kind: 'gameDraw' }
            );
            break;
          case 'opening':
            playCue({ kind: 'opening', mode: effect.mode });
            break;
          case 'combo':
            playCue({ kind: 'combo', level: effect.level });
            break;
          case 'reward':
            playCue({ kind: 'coin', count: Math.min(6, Math.ceil(effect.coins / 10)) });
            if (effect.level) timers.current.push(window.setTimeout(() => playCue({ kind: 'levelUp' }), 850));
            else if (effect.unlocked?.length || effect.achieved?.length) timers.current.push(window.setTimeout(() => playCue({ kind: 'unlock' }), 850));
            break;
          case 'packUnlock':
            playCue({ kind: 'unlock' });
            timers.current.push(window.setTimeout(() => playCue({ kind: 'coin', count: 4 }), 320));
            break;
        }

        timers.current.push(window.setTimeout(finish, durationOf(effect)));
      }),
    [finish, playCue]
  );

  const clear = useCallback(() => {
    if (active) finish();
  }, [active, finish]);

  useEffect(() => () => clearTimers(), []);

  const value = useMemo(() => ({ fire, clear }), [fire, clear]);
  const passive = active && (active.kind === 'combo' || routineReward(active));
  useScrollLock(Boolean(active && !passive));

  return (
    <FxContext.Provider value={value}>
      {children}
      {active && (
        <div
          key={active.id}
          className={cn(
            'no-pan fixed inset-0 z-[80] select-none overflow-hidden',
            passive ? 'pointer-events-none' : 'cursor-pointer'
          )}
          style={leaving ? { animation: 'fx-out 220ms ease-in both' } : undefined}
          onClick={passive ? undefined : finish}
          role="status"
          aria-live="polite"
        >
          <FxScene effect={active} />
        </div>
      )}
    </FxContext.Provider>
  );
}

export function useFx() {
  const ctx = useContext(FxContext);
  if (!ctx) throw new Error('useFx must be used within FxProvider');
  return ctx;
}

/* ───────────────────────────── Scenes ───────────────────────────── */

const FxScene = memo(function FxScene({ effect }: { effect: FxEffect }) {
  switch (effect.kind) {
    case 'round':
      return effect.outcome === 'win' ? <RoundWin {...effect} /> : <RoundLoss {...effect} />;
    case 'game':
      return effect.outcome === 'win' ? <GameWin {...effect} /> : <GameLoss {...effect} />;
    case 'opening':
      return <Opening {...effect} />;
    case 'combo':
      return <Combo {...effect} />;
    case 'reward':
      if (routineReward(effect)) return (
        <div className="absolute inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] flex justify-center">
          <div className="flex items-center gap-3 rounded-full border-2 border-ink bg-card px-4 py-2 text-sm font-black text-ink shadow-print-sm motion-safe:animate-press-in">
            {effect.xp > 0 && <span className="inline-flex items-center gap-1"><Sparkles className="h-4 w-4 text-cobalt-text" />+{effect.xp} XP</span>}
            {effect.coins > 0 && <span className="inline-flex items-center gap-1"><Coins className="h-4 w-4 fill-sun" />+{effect.coins} coins</span>}
          </div>
        </div>
      );
      return <Reward {...effect} />;
    case 'packUnlock':
      return <PackUnlock {...effect} />;
  }
});

function Caption({ title, detail, tone, delay = 260, tilt = -2 }: { title: string; detail?: string; tone: string; delay?: number; tilt?: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 flex-col items-center px-6 text-center">
      <span
        className="inline-block rounded-md border-[3px] border-ink bg-card px-5 py-2 font-display text-[clamp(2rem,9vw,3.4rem)] font-extrabold leading-none text-ink"
        style={{ ...anim('fx-pop', 520, delay), boxShadow: `6px 6px 0 ${tone}`, rotate: `${tilt}deg` }}
      >
        {title}
      </span>
      {detail && (
        <span className="mt-3 rounded bg-ink px-3 py-1 text-sm font-bold text-paper" style={anim('fx-rise', 380, delay + 220, 'ease-out')}>
          {detail}
        </span>
      )}
    </div>
  );
}

function Rays({ count, color, inner = 70, outer = 400, spin = 9000, rest = 0.9, delay = 0, width = 10 }: { count: number; color: string; inner?: number; outer?: number; spin?: number; rest?: number; delay?: number; width?: number }) {
  const half = (Math.PI / count) * (width / 20);
  return (
    <g className="fx-o" style={{ animation: `fx-spin ${spin}ms linear infinite` }}>
      <g className="fx-o" style={anim('fx-ray', 700, delay, 'cubic-bezier(.2,.8,.2,1)', { '--rest': rest } as CSSProperties)}>
        {Array.from({ length: count }, (_, i) => {
          const a = (2 * Math.PI * i) / count;
          const p = (r: number, d: number) => `${(200 + r * Math.cos(a + d)).toFixed(1)},${(200 + r * Math.sin(a + d)).toFixed(1)}`;
          return <polygon key={i} points={`${p(inner, -half * 0.3)} ${p(outer, -half)} ${p(outer, half)} ${p(inner, half * 0.3)}`} fill={color} />;
        })}
      </g>
    </g>
  );
}

function Rings({ color, n = 3, delay = 0, to = 2.4 }: { color: string; n?: number; delay?: number; to?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <circle
          key={i}
          cx="200"
          cy="200"
          r="70"
          fill="none"
          stroke={color}
          className="fx-c"
          style={anim('fx-ring', 900 + i * 120, delay + i * 140, 'cubic-bezier(.1,.7,.3,1)', { '--to': to + i * 0.4 } as CSSProperties)}
        />
      ))}
    </>
  );
}

function Confetti({ count = 28, inks }: { count?: number; inks: string[] }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const round = rnd(i, 9) > 0.72;
        const w = 6 + rnd(i, 2) * 9;
        return (
          <span
            key={i}
            className="absolute top-0 block"
            style={{
              left: `${rnd(i, 1) * 100}%`,
              width: w,
              height: round ? w : 10 + rnd(i, 3) * 12,
              borderRadius: round ? 999 : 1,
              background: inks[i % inks.length],
              animation: `fx-fall ${1500 + rnd(i, 5) * 1100}ms cubic-bezier(.25,.6,.45,1) ${rnd(i, 4) * 450}ms both`,
              '--dx': `${(rnd(i, 6) - 0.5) * 160}px`,
              '--rot': `${(rnd(i, 7) > 0.5 ? 1 : -1) * (360 + rnd(i, 8) * 540)}deg`,
              willChange: 'transform',
            } as CSSProperties}
          />
        );
      })}
    </div>
  );
}

const Stage = ({ children, dim = 0.35 }: { children: ReactNode; dim?: number }) => (
  <>
    <div className="absolute inset-0 bg-ink" style={{ opacity: dim, animation: 'fx-fade 200ms ease-out both' }} />
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {children}
    </svg>
  </>
);

/** Round won. In Speed, `intensity` (the streak) adds rays, glow and scale. */
function RoundWin({ mode, title, detail, intensity = 0 }: Extract<FxEffect, { kind: 'round' }>) {
  const ink = MODE_INK[mode];
  const heat = Math.min(10, intensity);
  const speed = mode === 'speed';
  const glow = speed ? 3 + heat * 1.6 : 4;
  return (
    <>
      <Stage dim={speed ? 0.25 + heat * 0.035 : 0.3}>
        <defs>
          <filter id="fx-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={glow} />
          </filter>
          <radialGradient id="fx-hot">
            <stop offset="0%" stopColor="white" stopOpacity={speed ? 0.35 + heat * 0.06 : 0.3} />
            <stop offset="100%" stopColor={ink.glow} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="200" cy="200" r={140 + heat * 10} fill="url(#fx-hot)" className="fx-c" style={anim('fx-pop', 600, 0)} />
        <Rays count={speed ? 14 + heat * 3 : 16} color={ink.main} rest={speed ? 0.55 + heat * 0.04 : 0.45} spin={speed ? Math.max(2200, 8000 - heat * 600) : 12000} />
        {speed && heat > 2 && <g filter="url(#fx-glow)"><Rays count={8 + heat * 2} color={ink.alt} inner={90} rest={0.4 + heat * 0.05} spin={5000} delay={120} width={6} /></g>}
        <Rings color={ink.alt} n={speed ? 3 + Math.min(3, Math.floor(heat / 3)) : 3} delay={80} />
        <g className="fx-c" style={anim('fx-pop', 560, 60, undefined, { '--peak': speed ? 1.15 + heat * 0.03 : 1.15 } as CSSProperties)}>
          <polygon points={starPoints(16, 118 + heat * 4, 88)} fill={ink.alt} transform="translate(6 6)" opacity="0.9" />
          <polygon points={starPoints(16, 118 + heat * 4, 88)} fill={ink.main} stroke="hsl(var(--ink))" strokeWidth="3" strokeLinejoin="round" />
        </g>
      </Stage>
      <Caption title={title} detail={detail} tone={ink.alt} />
    </>
  );
}

/** Round lost / drawn: a quiet ink stroke, no punishment. */
function RoundLoss({ mode, title, detail, outcome }: Extract<FxEffect, { kind: 'round' }>) {
  const ink = MODE_INK[mode];
  const draw = outcome === 'draw';
  return (
    <>
      <Stage dim={0.28}>
        {Array.from({ length: 18 }, (_, i) => (
          <circle
            key={i}
            cx={40 + rnd(i, 1) * 320}
            cy={80 + rnd(i, 2) * 60}
            r={3 + rnd(i, 3) * 5}
            fill="hsl(var(--ink-soft))"
            style={anim('fx-drip', 1100 + rnd(i, 4) * 400, rnd(i, 5) * 300, 'cubic-bezier(.4,0,.6,1)', { '--fall': `${160 + rnd(i, 6) * 120}px` } as CSSProperties)}
          />
        ))}
        {draw ? (
          <>
            <path d="M200 200 m-90 0 a90 90 0 0 1 90 -90 v180 a90 90 0 0 1 -90 -90z" fill={ink.main} opacity="0.85" className="fx-c" style={anim('fx-slide-l', 460, 0, 'cubic-bezier(.2,.9,.3,1)')} />
            <path d="M200 200 m90 0 a90 90 0 0 1 -90 90 v-180 a90 90 0 0 1 90 90z" fill={ink.alt} opacity="0.85" className="fx-c" style={anim('fx-slide-r', 460, 0, 'cubic-bezier(.2,.9,.3,1)')} />
          </>
        ) : (
          <path
            d="M70 232 C 130 210, 170 250, 230 226 S 320 214, 336 222"
            fill="none"
            stroke="hsl(var(--tomato))"
            strokeWidth="9"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1"
            style={anim('fx-draw', 520, 340, 'cubic-bezier(.6,0,.3,1)')}
          />
        )}
      </Stage>
      <Caption title={title} detail={detail} tone={draw ? ink.main : 'hsl(var(--ink) / 0.4)'} delay={120} tilt={draw ? 0 : 2} />
    </>
  );
}

function Laurel({ color }: { color: string }) {
  // Two branches hugging the badge, drawn up from the bottom.
  const R = 140;
  const leaves = Array.from({ length: 8 }, (_, i) => i);
  const side = (flip: boolean) => (
    <g transform={flip ? 'translate(400 0) scale(-1 1)' : undefined}>
      <path
        d={`M200 ${200 + R} A${R} ${R} 0 0 1 ${200 - R * Math.sin(2.2)} ${200 + R * Math.cos(2.2)}`}
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1"
        style={anim('fx-draw', 700, 300, 'ease-out')}
      />
      {leaves.map((i) => {
        const a = 0.25 + (i / 7) * 1.95; // radians from the bottom, sweeping up the left side
        const x = 200 - R * Math.sin(a);
        const y = 200 + R * Math.cos(a);
        const deg = (-a * 180) / Math.PI - 50;
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
            <ellipse cx="-14" cy="0" rx="17" ry="7.5" fill={color} stroke="hsl(var(--ink))" strokeWidth="1.5" className="fx-c" style={anim('fx-pop', 360, 380 + i * 70)} />
          </g>
        );
      })}
    </g>
  );
  return (
    <>
      {side(false)}
      {side(true)}
    </>
  );
}

/** Game won: each mode gets its own centrepiece. */
function GameWin({ mode, title, detail }: Extract<FxEffect, { kind: 'game' }>) {
  const ink = MODE_INK[mode];
  const inks = ['hsl(var(--pink))', 'hsl(var(--cobalt))', 'hsl(var(--sun))', 'hsl(var(--kelly))', 'hsl(var(--paper-raised, var(--paper)))'];
  return (
    <>
      <Stage dim={0.45}>
        <defs>
          <radialGradient id="fx-sun">
            <stop offset="0%" stopColor="white" stopOpacity="0.55" />
            <stop offset="60%" stopColor={ink.glow} stopOpacity="0.25" />
            <stop offset="100%" stopColor={ink.glow} stopOpacity="0" />
          </radialGradient>
        </defs>
        {mode === 'daily' ? (
          // Sunrise over the fold.
          <g>
            <circle cx="200" cy="300" r="250" fill="url(#fx-sun)" style={anim('fx-fade', 600, 0, 'ease-out')} />
            <g style={{ transformOrigin: '200px 300px', animation: 'fx-spin 30000ms linear infinite' }}>
              <g style={anim('fx-rise', 900, 0, 'cubic-bezier(.2,.8,.2,1)')}>
                {Array.from({ length: 18 }, (_, i) => {
                  const a = Math.PI + (Math.PI * i) / 17;
                  return <line key={i} x1={200 + 110 * Math.cos(a)} y1={300 + 110 * Math.sin(a)} x2={200 + 420 * Math.cos(a)} y2={300 + 420 * Math.sin(a)} stroke={i % 2 ? ink.alt : ink.main} strokeWidth="14" strokeLinecap="round" opacity="0.8" />;
                })}
              </g>
            </g>
            <circle cx="200" cy="300" r="100" fill={ink.main} stroke="hsl(var(--ink))" strokeWidth="4" style={anim('fx-rise', 800, 100, 'cubic-bezier(.2,.8,.2,1)')} />
            <line x1="-50" y1="300" x2="450" y2="300" stroke="hsl(var(--ink))" strokeWidth="5" />
          </g>
        ) : mode === 'coop' ? (
          // Two rings slide together; the overlap lights up.
          <g>
            <circle cx="200" cy="200" r="230" fill="url(#fx-sun)" />
            <Rays count={20} color={ink.main} rest={0.35} spin={16000} />
            <circle cx="160" cy="200" r="78" fill="none" stroke="hsl(var(--pink))" strokeWidth="14" className="fx-c" style={anim('fx-slide-l', 600, 0, 'cubic-bezier(.2,.9,.3,1)')} />
            <circle cx="240" cy="200" r="78" fill="none" stroke="hsl(var(--cobalt))" strokeWidth="14" className="fx-c" style={anim('fx-slide-r', 600, 0, 'cubic-bezier(.2,.9,.3,1)')} />
            <path d="M200 135 A78 78 0 0 1 200 265 A78 78 0 0 1 200 135z" fill={ink.main} className="fx-c" style={anim('fx-pop', 500, 560)} />
            <Rings color={ink.alt} delay={600} />
          </g>
        ) : mode === 'pvp' || mode === 'ranked' ? (
          // Laurels and a burst: a trophy moment.
          <g>
            <circle cx="200" cy="200" r="230" fill="url(#fx-sun)" />
            <Rays count={24} color={ink.main} rest={0.4} spin={14000} />
            <g className="fx-c" style={anim('fx-pop', 600, 100)}>
              <polygon points={starPoints(24, 112, 96)} fill={mode === 'ranked' ? 'hsl(var(--sun))' : 'hsl(var(--cobalt))'} stroke="hsl(var(--ink))" strokeWidth="3" />
            </g>
            <Laurel color="hsl(var(--kelly))" />
            <Rings color={ink.alt} delay={250} />
          </g>
        ) : mode === 'speed' ? (
          // Light-speed tunnel.
          <g>
            <circle cx="200" cy="200" r="230" fill="url(#fx-sun)" />
            {Array.from({ length: 40 }, (_, i) => {
              const a = (2 * Math.PI * i) / 40 + rnd(i, 1) * 0.1;
              const r0 = 40 + rnd(i, 2) * 60;
              return (
                <line
                  key={i}
                  x1={200 + r0 * Math.cos(a)}
                  y1={200 + r0 * Math.sin(a)}
                  x2={200 + 420 * Math.cos(a)}
                  y2={200 + 420 * Math.sin(a)}
                  stroke={i % 3 ? ink.alt : ink.main}
                  strokeWidth={2 + rnd(i, 3) * 6}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="1"
                  style={anim('fx-draw', 400 + rnd(i, 4) * 300, rnd(i, 5) * 300, 'ease-out')}
                />
              );
            })}
            <Rings color="white" n={4} to={3} />
          </g>
        ) : (
          // Solo: the big riso star.
          <g>
            <circle cx="200" cy="200" r="230" fill="url(#fx-sun)" />
            <Rays count={18} color={ink.main} rest={0.5} spin={12000} />
            <g className="fx-c" style={anim('fx-pop', 600, 80)}>
              <polygon points={starPoints(12, 140, 96)} fill={ink.alt} transform="translate(8 8)" />
              <polygon points={starPoints(12, 140, 96)} fill={ink.main} stroke="hsl(var(--ink))" strokeWidth="3" />
            </g>
            <Rings color={ink.alt} delay={160} />
          </g>
        )}
      </Stage>
      <Confetti inks={inks} count={mode === 'speed' ? 36 : 28} />
      <Caption title={title} detail={detail} tone={ink.main} delay={420} />
    </>
  );
}

/** Game lost: slow ink rain and a calm headline. */
function GameLoss({ mode, title, detail, outcome }: Extract<FxEffect, { kind: 'game' }>) {
  const ink = MODE_INK[mode];
  const draw = outcome === 'draw';
  return (
    <>
      <Stage dim={0.5}>
        {Array.from({ length: 36 }, (_, i) => (
          <rect
            key={i}
            x={rnd(i, 1) * 400}
            y={-20}
            width="2.5"
            height={14 + rnd(i, 2) * 22}
            rx="1.2"
            fill="hsl(var(--paper))"
            opacity={0.35 + rnd(i, 3) * 0.3}
            style={anim('fx-drip', 1400 + rnd(i, 4) * 900, rnd(i, 5) * 900, 'linear', { '--fall': '440px' } as CSSProperties)}
          />
        ))}
        {draw ? (
          <g>
            <circle cx="170" cy="200" r="70" fill={ink.main} opacity="0.85" className="fx-c" style={anim('fx-slide-l', 600, 0, 'cubic-bezier(.2,.9,.3,1)')} />
            <circle cx="230" cy="200" r="70" fill={ink.alt} opacity="0.85" className="fx-c" style={anim('fx-slide-r', 600, 0, 'cubic-bezier(.2,.9,.3,1)')} />
          </g>
        ) : (
          <circle cx="200" cy="200" r="110" fill="none" stroke="hsl(var(--paper) / 0.4)" strokeWidth="2" strokeDasharray="4 8" className="fx-c" style={anim('fx-pop', 900, 0, 'ease-out', { '--peak': 1.02 } as CSSProperties)} />
        )}
      </Stage>
      <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 flex-col items-center px-6 text-center">
        <span className="font-display text-[clamp(2.2rem,10vw,3.6rem)] font-extrabold leading-none text-paper" style={anim('fx-tilt-in', 700, 200, 'cubic-bezier(.2,.8,.2,1)')}>
          {title}
        </span>
        {detail && (
          <span className="mt-3 text-base font-semibold text-paper/80" style={anim('fx-fade', 500, 600, 'ease-out')}>
            {detail}
          </span>
        )}
      </div>
    </>
  );
}

/** Match opening: two searchlights sweep in and cross. Co-op beams converge instead. */
function Opening({ mode, left, right, title }: Extract<FxEffect, { kind: 'opening' }>) {
  const coop = mode === 'coop';
  const lc = coop ? 'hsl(var(--kelly))' : 'hsl(var(--pink))';
  const rc = coop ? 'hsl(var(--sun))' : 'hsl(var(--cobalt))';
  return (
    <>
      <div className="absolute inset-0 bg-ink" style={{ opacity: 0.88, animation: 'fx-fade 160ms ease-out both' }} />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <linearGradient id="fx-beam-l" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={lc} stopOpacity="0.95" />
            <stop offset="100%" stopColor={lc} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fx-beam-r" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={rc} stopOpacity="0.95" />
            <stop offset="100%" stopColor={rc} stopOpacity="0" />
          </linearGradient>
          <filter id="fx-soft" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>
        <g filter="url(#fx-soft)">
          <polygon points="-10,440 -55,-90 35,-90" fill="url(#fx-beam-l)" style={{ transformOrigin: '-10px 440px', ...anim('fx-beam-l', 900, 0, 'cubic-bezier(.3,.7,.2,1)') }} />
          <polygon points="410,440 365,-90 455,-90" fill="url(#fx-beam-r)" style={{ transformOrigin: '410px 440px', ...anim('fx-beam-r', 900, 80, 'cubic-bezier(.3,.7,.2,1)') }} />
        </g>
        <circle cx="200" cy="150" r="30" fill="white" className="fx-c" style={anim('fx-flash', 700, 900, 'ease-out')} />
        <g style={anim('fx-fade', 300, 950, 'ease-out')}>
          <Rays count={coop ? 20 : 12} color={coop ? lc : 'white'} inner={40} outer={300} rest={0.08} spin={20000} />
        </g>
        <line x1="-20" y1="200" x2="420" y2="200" stroke="hsl(var(--paper) / 0.2)" strokeWidth="1.5" pathLength={1} strokeDasharray="1" style={anim('fx-draw', 600, 900, 'ease-out')} />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-paper">
        {title && (
          <span className="rounded border-2 border-paper/50 px-3 py-0.5 text-sm font-bold text-paper/90" style={anim('fx-fade', 400, 300, 'ease-out')}>
            {title}
          </span>
        )}
        <div className="flex w-full max-w-md items-center justify-between gap-3">
          <Fighter side="l" color={lc} {...left} />
          <span
            className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-[3px] border-paper bg-ink font-display text-xl font-black"
            style={anim('fx-pop', 500, 950)}
          >
            {coop ? '+' : 'vs'}
          </span>
          {right ? <Fighter side="r" color={rc} {...right} /> : <div className="flex-1" />}
        </div>
      </div>
    </>
  );
}

function Fighter({ name, detail, side, color }: { name: string; detail?: string; side: 'l' | 'r'; color: string }) {
  return (
    <div className={cn('min-w-0 flex-1', side === 'r' && 'text-right')} style={anim(side === 'l' ? 'fx-slide-l' : 'fx-slide-r', 560, 650, 'cubic-bezier(.2,.9,.3,1.1)')}>
      <p className="truncate font-display text-[clamp(1.5rem,7vw,2.4rem)] font-extrabold leading-none" style={{ textShadow: `3px 3px 0 ${color}` }}>
        {name}
      </p>
      {detail && <p className="mt-1 text-sm font-bold text-paper/75">{detail}</p>}
    </div>
  );
}

/** Speed combo: a quick flare at the top of the screen; grows with the streak. */
function Combo({ level, label }: Extract<FxEffect, { kind: 'combo' }>) {
  const heat = Math.min(10, level);
  return (
    <div className="absolute inset-x-0 top-[12%] flex justify-center">
      <svg width={220 + heat * 16} height={120 + heat * 8} viewBox="0 0 400 220" className="absolute -top-8" aria-hidden>
        <g style={{ transformOrigin: '200px 110px', ...anim('fx-ray', 500, 0, 'ease-out', { '--rest': 0 } as CSSProperties) }}>
          {Array.from({ length: 10 + heat * 2 }, (_, i) => {
            const a = (2 * Math.PI * i) / (10 + heat * 2);
            return <line key={i} x1={200 + 40 * Math.cos(a)} y1={110 + 30 * Math.sin(a)} x2={200 + 190 * Math.cos(a)} y2={110 + 100 * Math.sin(a)} stroke={i % 2 ? 'hsl(var(--sun))' : 'hsl(var(--tomato))'} strokeWidth={3 + heat * 0.4} strokeLinecap="round" />;
          })}
        </g>
      </svg>
      <span
        className="relative rounded-md border-[3px] border-ink bg-sun px-4 py-1 font-display text-2xl font-black text-on-sun"
        style={{ ...anim('fx-count', 420, 0), boxShadow: `0 0 ${8 + heat * 4}px hsl(var(--sun)), 4px 4px 0 hsl(var(--tomato))` }}
      >
        {label}
      </span>
    </div>
  );
}

const PACK_SLOT_SHORT: Record<Slot, string> = {
  theme: 'Theme',
  banner: 'Banner',
  frame: 'Frame',
  paper: 'Board',
  keys: 'Keys',
  tiles: 'Tiles',
  ink: 'Ink',
  title: 'Title',
};

/** Reward drop: editorial press award card with unhurried stagger & tap-to-continue hint. */
function Reward({ xp, coins, level, unlocked, achieved }: Extract<FxEffect, { kind: 'reward' }>) {
  const inks = ['hsl(var(--sun))', 'hsl(var(--pink))', 'hsl(var(--kelly))', 'hsl(var(--cobalt))', 'hsl(var(--paper))'];
  const headline = level ? `Level ${level}!` : unlocked?.length ? 'Fresh Loot!' : achieved?.length ? 'Trophy Earned!' : 'Press Rewards';

  return (
    <>
      <Stage dim={0.55}>
        <defs>
          <radialGradient id="fx-reward-glow">
            <stop offset="0%" stopColor="white" stopOpacity="0.48" />
            <stop offset="55%" stopColor="hsl(var(--sun))" stopOpacity="0.22" />
            <stop offset="100%" stopColor="hsl(var(--sun))" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="200" cy="200" r="240" fill="url(#fx-reward-glow)" style={anim('fx-fade', 500, 0, 'ease-out')} />
        <Rays count={20} color="hsl(var(--sun))" rest={0.36} spin={18000} />
        <Rings color="hsl(var(--pink))" n={3} delay={120} to={2.6} />
      </Stage>
      <Confetti inks={inks} count={level || unlocked?.length ? 34 : 20} />

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5">
        <div
          className="w-full max-w-sm overflow-hidden rounded-xl border-[3px] border-ink bg-card shadow-[8px_8px_0_hsl(var(--ink))]"
          style={anim('fx-pop', 540, 80)}
        >
          {/* Editorial top banner */}
          <div className="flex items-center justify-between border-b-[3px] border-ink bg-sun px-4 py-2.5 text-on-sun">
            <span className="inline-flex items-center gap-1.5 font-display text-xl font-black leading-none tracking-tight">
              <Sparkles className="h-5 w-5 shrink-0" />
              {headline}
            </span>
            {level ? (
              <span className="rounded-full border-2 border-ink bg-pink px-2.5 py-0.5 text-xs font-black uppercase text-on-pink">
                Lvl {level}
              </span>
            ) : null}
          </div>

          <div className="space-y-3 p-4">
            {/* XP + Coins counters */}
            <div className={cn('grid gap-2.5', coins > 0 ? 'grid-cols-2' : 'grid-cols-1')}>
              <div
                className="flex flex-col items-center justify-center rounded-lg border-2 border-ink bg-paper px-3 py-3 shadow-print-sm"
                style={anim('fx-count', 460, 220)}
              >
                <span className="text-[10px] font-black uppercase tracking-wider text-ink-soft">Experience</span>
                <span className="numeral mt-0.5 font-display text-3xl font-black leading-none text-cobalt">
                  +{xp} <span className="text-base">XP</span>
                </span>
              </div>
              {coins > 0 && (
                <div
                  className="flex flex-col items-center justify-center rounded-lg border-2 border-ink bg-sun/25 px-3 py-3 shadow-print-sm"
                  style={anim('fx-count', 460, 360)}
                >
                  <span className="text-[10px] font-black uppercase tracking-wider text-ink-soft">Coins</span>
                  <span className="numeral mt-0.5 inline-flex items-center gap-1 font-display text-3xl font-black leading-none text-ink">
                    <Coins className="h-5 w-5 text-sun" />+{coins}¢
                  </span>
                </div>
              )}
            </div>

            {/* Achievements */}
            {achieved && achieved.length > 0 && (
              <div className="space-y-1.5">
                {achieved.map((a, i) => (
                  <div
                    key={`a-${a}`}
                    className="flex items-center gap-2 rounded-lg border-2 border-ink bg-cobalt px-3 py-2 text-on-cobalt shadow-print-sm"
                    style={anim('fx-pop', 480, 680 + i * 180)}
                  >
                    <Trophy className="h-4 w-4 shrink-0 text-sun" />
                    <span className="truncate font-display text-base font-extrabold leading-tight">{a}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Unlocked items */}
            {unlocked && unlocked.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-ink-soft">
                  Added to Locker
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {unlocked.map((u, i) => (
                    <span
                      key={u}
                      className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-kelly px-3 py-1 text-xs font-extrabold text-on-kelly shadow-print-sm"
                      style={anim('fx-pop', 440, 860 + (achieved?.length ?? 0) * 180 + i * 140)}
                    >
                      <Sparkles className="h-3 w-3 shrink-0" />
                      {u}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <span
          className="mt-4 rounded-full border-2 border-paper/35 bg-ink/80 px-3.5 py-1 text-xs font-bold text-paper/90"
          style={anim('fx-fade', 450, 1100, 'ease-out')}
        >
          Tap anywhere to continue
        </span>
      </div>
    </>
  );
}

/** Full-screen Pack Unlock / Gift Unwrap showcase celebration. */
function PackUnlock({
  packId,
  packName,
  tagline,
  fromName,
  note,
  itemCount,
}: Extract<FxEffect, { kind: 'packUnlock' }>) {
  const pack = PACK_BY_ID.get(packId) ?? null;
  const packItems = (pack?.items ?? [])
    .map((id) => CATALOG_BY_ID.get(id))
    .filter((i): i is NonNullable<typeof i> => Boolean(i));
  const themeItem = packItems.find((i) => i.slot === 'theme');
  const bannerItem = packItems.find((i) => i.slot === 'banner');
  const frameItem = packItems.find((i) => i.slot === 'frame');
  const paperItem = packItems.find((i) => i.slot === 'paper');
  const keysItem = packItems.find((i) => i.slot === 'keys');

  const swPaper = themeItem?.swatch[0] ?? '#F2EFE6';
  const swInk = themeItem?.swatch[1] ?? '#1B2140';
  const swAccent = themeItem?.swatch[2] ?? '#FF3E8A';
  const swDark = themeItem?.swatch[3];
  const inks = [swAccent, 'hsl(var(--sun))', 'hsl(var(--pink))', 'hsl(var(--kelly))', 'hsl(var(--paper))'];

  return (
    <>
      <Stage dim={0.62}>
        <defs>
          <radialGradient id="fx-pack-glow">
            <stop offset="0%" stopColor="white" stopOpacity="0.55" />
            <stop offset="55%" stopColor={swAccent} stopOpacity="0.32" />
            <stop offset="100%" stopColor={swAccent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="200" cy="200" r="250" fill="url(#fx-pack-glow)" style={anim('fx-fade', 500, 0, 'ease-out')} />
        <Rays count={24} color={swAccent} rest={0.42} spin={15000} />
        <Rings color="hsl(var(--sun))" n={4} delay={100} to={2.9} />
      </Stage>
      <Confetti inks={inks} count={42} />

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5">
        <span
          className="mb-3 inline-flex items-center gap-1.5 rounded-full border-[3px] border-ink bg-pink px-4 py-1 font-display text-sm font-black uppercase tracking-wider text-on-pink shadow-print"
          style={anim('fx-pop', 460, 60)}
        >
          {fromName ? <Gift className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
          {fromName ? `Gift from ${fromName}` : 'Pack Unlocked!'}
        </span>

        <div
          className="w-full max-w-[21rem] overflow-hidden rounded-xl border-[3px] border-ink bg-card shadow-[8px_8px_0_hsl(var(--ink))]"
          style={anim('fx-pop', 580, 180)}
        >
          {/* Full Market-style Pack Showcase */}
          <div className="border-b-[3px] border-ink bg-paper-sunk">
            <div className="relative h-24 w-full">
              {bannerItem ? (
                <Banner
                  banner={bannerItem.key}
                  colors={null}
                  className="flex h-full w-full items-center justify-between gap-2 px-3.5"
                >
                  <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
                    <ProfileFrame name="WM" frame={frameItem?.key ?? 'none'} size={58} />
                  </span>
                  {themeItem && (
                    <span className="relative flex h-12 w-16 shrink-0 overflow-hidden rounded border-2 border-ink shadow-print-sm">
                      <span className="flex flex-1 flex-col justify-between p-1" style={{ background: swPaper, color: swInk }}>
                        <span className="font-display text-xs font-black leading-none">Aa</span>
                        <span className="h-1.5 w-5 rounded-sm" style={{ background: swAccent }} />
                      </span>
                      {swDark && (
                        <span className="flex w-[38%] flex-col justify-between p-1" style={{ background: swDark, color: swPaper }}>
                          <span className="font-display text-[10px] font-black leading-none">Aa</span>
                          <span className="h-1.5 w-3 rounded-sm" style={{ background: swAccent }} />
                        </span>
                      )}
                    </span>
                  )}
                </Banner>
              ) : (
                <div
                  className="flex h-full w-full items-center justify-between gap-2 px-3.5"
                  style={{ background: swPaper, color: swInk }}
                >
                  <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
                    <ProfileFrame name="WM" frame={frameItem?.key ?? 'none'} size={58} />
                  </span>
                  <span className="h-3.5 w-14 rounded-sm border-2 border-ink" style={{ background: swAccent }} />
                </div>
              )}
            </div>

            <div
              className={cn(
                'flex h-9 items-center justify-between gap-2 border-t-2 border-ink bg-paper-raised px-3',
                paperItem && paperItem.key !== 'plain' && `paper-swatch-${paperItem.key}`
              )}
            >
              <span className="flex items-center gap-1">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-[3px] border border-ink bg-kelly font-display text-[10px] font-black text-on-kelly">
                  W
                </span>
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-[3px] border border-ink bg-sun font-display text-[10px] font-black text-on-sun">
                  M
                </span>
              </span>
              {keysItem && (
                <span className="flex items-center gap-1">
                  {['Q', 'W', 'E'].map((ch) => (
                    <span
                      key={ch}
                      className="grid h-6 w-5 place-items-center rounded-[3px] border text-[10px] font-bold"
                      style={{
                        background: keysItem.swatch[0] ?? '#FBF9F3',
                        color: keysItem.swatch[1] ?? '#1B2140',
                        borderColor: keysItem.swatch[1] ?? '#1B2140',
                      }}
                    >
                      {ch}
                    </span>
                  ))}
                </span>
              )}
            </div>
          </div>

          <div className="p-4 text-center">
            <h2 className="font-display text-2xl font-black leading-tight text-ink">{packName}</h2>
            {(tagline || pack?.tagline) && (
              <p className="mt-1 text-xs leading-snug text-ink-soft">{tagline || pack?.tagline}</p>
            )}

            {packItems.length > 0 && (
              <div className="mt-3 flex flex-wrap justify-center gap-1">
                {packItems.map((piece, idx) => (
                  <span
                    key={piece.id}
                    className="inline-flex items-center gap-0.5 rounded-full border border-ink/40 bg-kelly/20 px-2 py-0.5 text-[10px] font-extrabold text-ink"
                    style={anim('fx-pop', 360, 480 + idx * 80)}
                  >
                    {PACK_SLOT_SHORT[piece.slot]}
                  </span>
                ))}
              </div>
            )}

            {note && (
              <div
                className="mt-3 rounded-lg border-2 border-dashed border-ink/30 bg-paper-sunk/80 px-3 py-2 text-left"
                style={anim('fx-rise', 420, 620, 'ease-out')}
              >
                <p className="flex items-start gap-1.5 text-xs italic text-ink">
                  <Heart className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-pink text-pink" />
                  <span>“{note}”</span>
                </p>
              </div>
            )}

            <p className="mt-3 text-[11px] font-bold text-kelly">
              {itemCount ? `${itemCount} pieces added to your Locker` : 'Added to your Locker'}
            </p>
          </div>
        </div>

        <span
          className="mt-4 rounded-full border-2 border-paper/35 bg-ink/80 px-3.5 py-1 text-xs font-bold text-paper/90"
          style={anim('fx-fade', 450, 1200, 'ease-out')}
        >
          Tap anywhere to continue
        </span>
      </div>
    </>
  );
}
