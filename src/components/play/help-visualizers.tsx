'use client';

import type { ReactNode } from 'react';
import { BookOpen, Clock, Compass, Dices, Flame, Globe2, Handshake, Heart, Languages, Lock, Sparkles, Star, Swords, Trophy, Vote, Zap } from 'lucide-react';

import type { HowToId } from '@/components/play/how-to';
import { MiniTile, useLoop, type Accent } from '@/components/play/mode-primitives';
import { cn } from '@/lib/utils';

export interface HelpSlide {
  title: string;
  body: string;
  tip?: string;
  renderVisual: () => ReactNode;
}

export interface GameHelpGuide {
  id: HowToId;
  title: string;
  accent: Accent;
  players: string;
  pace: string;
  summary: string;
  variants?: { id: HowToId; label: string }[];
  slides: HelpSlide[];
}

/* ───────────────────────────────────────────────────────────────────────────
 * Shared micro-primitives for rich tutorial diagrams
 * ─────────────────────────────────────────────────────────────────────────── */

function PillTag({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border-[1.5px] border-ink px-2 py-0.5 font-display text-[0.68rem] font-black uppercase tracking-wide shadow-[1.5px_1.5px_0_var(--shadow-ink)]',
        className
      )}
    >
      {children}
    </span>
  );
}

/* ── 1. CLASSIC WORDLE (SOLO) ────────────────────────────────────────────── */

function VisWordleType() {
  const f = useLoop(8, 520);
  const word = 'CRANE';
  const typed = word.slice(0, Math.min(5, f + 1));
  const submitted = f >= 5;
  const marks = ['absent', 'correct', 'present', 'absent', 'correct'] as const;
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex gap-1.5">
        {Array.from({ length: 5 }, (_, i) => (
          <MiniTile
            key={i}
            ch={typed[i]}
            size={36}
            state={submitted ? marks[i] : typed[i] ? 'filled' : undefined}
            className="transition-transform duration-200"
          />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <PillTag className={submitted ? 'bg-kelly text-on-kelly' : 'bg-card text-ink'}>
          {submitted ? 'Clues revealed!' : 'Type 5 letters → Enter'}
        </PillTag>
      </div>
    </div>
  );
}

function VisWordleColors() {
  return (
    <div className="grid w-full max-w-[18.5rem] grid-cols-3 gap-2 text-center">
      {[
        { ch: 'R', state: 'correct' as const, label: 'Exact spot', sub: 'Keep it here' },
        { ch: 'A', state: 'present' as const, label: 'In word', sub: 'Move it' },
        { ch: 'C', state: 'absent' as const, label: 'Not in word', sub: 'Skip it' },
      ].map((item) => (
        <div
          key={item.ch}
          className="flex flex-col items-center gap-1 rounded-xl border-2 border-ink bg-card px-2 py-2.5 shadow-print-sm"
        >
          <MiniTile ch={item.ch} state={item.state} size={34} />
          <span className="mt-0.5 font-display text-xs font-black leading-tight">{item.label}</span>
          <span className="text-[0.65rem] font-semibold text-ink-soft">{item.sub}</span>
        </div>
      ))}
    </div>
  );
}

function VisWordleSolve() {
  const f = useLoop(4, 720);
  const rows: { word: string; marks: ('correct' | 'present' | 'absent')[] }[] = [
    { word: 'CRANE', marks: ['absent', 'correct', 'present', 'absent', 'correct'] },
    { word: 'BRAVE', marks: ['absent', 'correct', 'correct', 'absent', 'correct'] },
    { word: 'TRACE', marks: ['correct', 'correct', 'correct', 'correct', 'correct'] },
  ];
  const shown = Math.min(3, f + 1);
  return (
    <div className="flex flex-col items-center gap-1.5">
      {rows.slice(0, shown).map((r, ri) => (
        <div key={ri} className="flex gap-1">
          {r.word.split('').map((ch, ci) => (
            <MiniTile key={ci} ch={ch} state={r.marks[ci]} size={26} />
          ))}
        </div>
      ))}
      {shown === 3 && (
        <PillTag className="mt-1 bg-kelly text-on-kelly animate-stamp-in">
          <Trophy className="h-3 w-3" /> Solved in 3/6!
        </PillTag>
      )}
    </div>
  );
}

/* ── 2. MULTIPLAYER WORDLE ───────────────────────────────────────────────── */

function VisMultiRace() {
  const f = useLoop(5, 650);
  const p1Rows = Math.min(3, Math.floor(f / 2) + 1);
  const p2Rows = Math.min(2, Math.floor((f + 1) / 2));
  return (
    <div className="flex w-full max-w-[19rem] items-center justify-center gap-3">
      <div className="flex flex-1 flex-col items-center gap-1 rounded-xl border-2 border-ink bg-card p-2 shadow-print-sm">
        <span className="font-display text-[0.7rem] font-black text-pink">You</span>
        {Array.from({ length: p1Rows }, (_, r) => (
          <div key={r} className="flex gap-[3px]">
            {(['correct', 'present', 'absent', 'correct', 'correct'] as const).map((s, c) => (
              <MiniTile key={c} size={14} state={r === 2 ? 'correct' : s} />
            ))}
          </div>
        ))}
      </div>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-ink bg-cobalt text-on-cobalt shadow-print-sm">
        <Swords className="h-4 w-4" />
      </span>
      <div className="flex flex-1 flex-col items-center gap-1 rounded-xl border-2 border-ink bg-card p-2 shadow-print-sm">
        <span className="font-display text-[0.7rem] font-black text-cobalt">Rival</span>
        {Array.from({ length: Math.max(1, p2Rows) }, (_, r) => (
          <div key={r} className="flex gap-[3px]">
            {(['absent', 'present', 'absent', 'present', 'correct'] as const).map((s, c) => (
              <MiniTile key={c} size={14} state={s} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function VisMultiModes() {
  return (
    <div className="grid w-full max-w-[19rem] grid-cols-2 gap-2.5">
      <div className="flex flex-col items-center gap-1.5 rounded-xl border-2 border-ink bg-card p-2.5 text-center shadow-print-sm">
        <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-ink bg-pink text-on-pink">
          <Swords className="h-4 w-4" />
        </span>
        <span className="font-display text-xs font-black">Versus / Ranked</span>
        <span className="text-[0.65rem] font-semibold leading-tight text-ink-soft">
          Solve first or in fewer guesses to claim the round
        </span>
      </div>
      <div className="flex flex-col items-center gap-1.5 rounded-xl border-2 border-ink bg-card p-2.5 text-center shadow-print-sm">
        <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-ink bg-kelly text-on-kelly">
          <Handshake className="h-4 w-4" />
        </span>
        <span className="font-display text-xs font-black">Co-op</span>
        <span className="text-[0.65rem] font-semibold leading-tight text-ink-soft">
          Alternate guesses on one shared board together
        </span>
      </div>
    </div>
  );
}

function VisMultiRounds() {
  const f = useLoop(4, 700);
  const wins = Math.min(2, f);
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-card px-4 py-2.5 shadow-print-sm">
        <span className="font-display text-xs font-black">Best of 3</span>
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={cn(
                'grid h-6 w-6 place-items-center rounded-full border-2 border-ink text-[0.65rem] font-black transition-colors',
                i < wins ? 'bg-kelly text-on-kelly' : 'bg-paper text-ink-soft'
              )}
            >
              {i < wins ? '✓' : i + 1}
            </span>
          ))}
        </div>
      </div>
      <PillTag className="bg-sun text-on-sun">+24 Ranked ELO on match win</PillTag>
    </div>
  );
}

/* ── 3. SPEED BLITZ ──────────────────────────────────────────────────────── */

function VisSpeedChain() {
  const f = useLoop(6, 540);
  const words = ['FAST', 'ZOOM', 'RUSH'];
  const idx = Math.floor(f / 2);
  const solved = f % 2 === 1;
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-center gap-2">
        <span className="numeral rounded-md border-2 border-ink bg-ink px-2 py-0.5 text-xs font-black text-paper">
          Word #{idx + 1}
        </span>
        {solved && (
          <PillTag className="bg-kelly text-on-kelly animate-stamp-in">+12s</PillTag>
        )}
      </div>
      <div className="flex gap-1.5">
        {words[idx].split('').map((c, i) => (
          <MiniTile key={`${idx}-${i}`} ch={c} size={34} state={solved ? 'correct' : 'filled'} />
        ))}
      </div>
    </div>
  );
}

function VisSpeedClock() {
  const f = useLoop(8, 380);
  const pct = f < 5 ? 88 - f * 14 : 62;
  const bonus = f >= 5;
  return (
    <div className="flex w-full max-w-[17rem] flex-col items-center gap-2.5">
      <div className="flex w-full items-center justify-between text-xs font-extrabold">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5 text-tomato" /> Live Bank
        </span>
        <span className={cn('numeral font-black', bonus ? 'text-kelly' : 'text-ink')}>
          {bonus ? '2:48 (+14s!)' : '2:34'}
        </span>
      </div>
      <div className="h-4 w-full overflow-hidden rounded-full border-2 border-ink bg-card shadow-print-sm">
        <div
          className={cn(
            'h-full transition-all duration-300',
            bonus ? 'bg-kelly' : pct < 35 ? 'bg-tomato' : 'bg-sun'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex gap-1.5 text-[0.65rem] font-black">
        <PillTag className="bg-kelly text-on-kelly">2 tries: +14s</PillTag>
        <PillTag className="bg-sun text-on-sun">4 tries: +8s</PillTag>
      </div>
    </div>
  );
}

function VisSpeedStreak() {
  const f = useLoop(4, 650);
  const streak = f + 1;
  return (
    <div className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-card px-5 py-3 shadow-print-sm">
      <Flame className={cn('h-9 w-9 text-tomato transition-transform', streak >= 3 && 'scale-110')} />
      <div>
        <div className="font-display text-2xl font-black leading-none text-tomato">×{streak} Streak</div>
        <div className="mt-1 text-xs font-bold text-ink-soft">Solve consecutively without missing</div>
      </div>
    </div>
  );
}

/* ── 4. CROSSWORD (DICTIONARY CLUES) ─────────────────────────────────────── */

function VisCrosswordGrid() {
  const f = useLoop(6, 560);
  const across = 'WORD';
  const typed = across.slice(0, Math.min(4, f));
  const done = f >= 4;
  return (
    <div className="flex items-center gap-4">
      <div className="grid grid-cols-4 gap-[3px] rounded-lg border-2 border-ink bg-ink p-1.5 shadow-print-sm">
        {Array.from({ length: 4 }, (_, i) => (
          <MiniTile key={`r1-${i}`} ch={typed[i]} state={done ? 'correct' : typed[i] ? 'filled' : undefined} size={26} />
        ))}
        <span className="h-[26px] w-[26px] rounded-[2px] bg-[#0B0E1D]" />
        <MiniTile ch="A" state="present" size={26} />
        <span className="h-[26px] w-[26px] rounded-[2px] bg-[#0B0E1D]" />
        <MiniTile ch="A" state={done ? 'correct' : 'filled'} size={26} />
        <span className="h-[26px] w-[26px] rounded-[2px] bg-[#0B0E1D]" />
        <MiniTile ch="R" state="present" size={26} />
        <span className="h-[26px] w-[26px] rounded-[2px] bg-[#0B0E1D]" />
        <MiniTile ch="Y" state={done ? 'correct' : 'filled'} size={26} />
      </div>
      <div className="flex max-w-[8.5rem] flex-col gap-1.5">
        <PillTag className="w-fit bg-cobalt text-on-cobalt">1 Across</PillTag>
        <p className="text-xs font-bold leading-snug text-ink">
          Tap the active square again to flip Across ↔ Down.
        </p>
      </div>
    </div>
  );
}

function VisCrosswordDefs() {
  const f = useLoop(3, 1000);
  const defs = [
    { n: '1/3', text: 'A single unit of language' },
    { n: '2/3', text: 'A brief remark or promise' },
    { n: '3/3', text: 'News or message received' },
  ];
  const cur = defs[f];
  return (
    <div className="w-full max-w-[18.5rem] rounded-xl border-2 border-ink bg-card p-3 shadow-print-sm">
      <div className="flex items-center justify-between">
        <span className="font-display text-xs font-black uppercase text-cobalt">1 Across · 4 letters</span>
        <PillTag className="bg-sun text-on-sun">Def {cur.n} →</PillTag>
      </div>
      <p className="mt-2 font-display text-sm font-extrabold leading-snug">“{cur.text}”</p>
    </div>
  );
}

function VisCrosswordRace() {
  const f = useLoop(4, 700);
  const pct = 50 + f * 15;
  return (
    <div className="flex w-full max-w-[18.5rem] flex-col gap-2 rounded-xl border-2 border-ink bg-card p-3 shadow-print-sm">
      <div className="flex items-center justify-between text-xs font-black">
        <span className="text-cobalt">You · {Math.min(100, pct)}%</span>
        <PillTag className="bg-kelly text-on-kelly">Speed +1,420</PillTag>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full border border-ink bg-paper">
        <div className="h-full bg-cobalt transition-all duration-300" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <div className="flex items-center justify-between text-[0.7rem] font-bold text-ink-soft">
        <span>Clean sweep: +600</span>
        <span>Reveal: −200</span>
      </div>
    </div>
  );
}

/* ── 5. CROSSWORD (CODEWORD CIPHER) ──────────────────────────────────────── */

function VisCipherNumbers() {
  const cells = [
    { n: 7, ch: 'E', hi: true },
    { n: 12, ch: 'V', hi: false },
    { n: 7, ch: 'E', hi: true },
    { n: 4, ch: 'R', hi: false },
    { n: 19, ch: 'Y', hi: false },
  ];
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex gap-1.5">
        {cells.map((c, i) => (
          <div
            key={i}
            className={cn(
              'relative grid h-11 w-11 place-items-center rounded-lg border-2 border-ink font-display text-lg font-black shadow-print-sm',
              c.hi ? 'bg-sun text-on-sun' : 'bg-card text-ink'
            )}
          >
            <span className="absolute left-1 top-0.5 font-sans text-[0.55rem] font-extrabold opacity-80">{c.n}</span>
            <span className="translate-y-1">{c.ch}</span>
          </div>
        ))}
      </div>
      <span className="text-xs font-extrabold text-ink-soft">Every square numbered 7 = the exact same letter!</span>
    </div>
  );
}

function VisCipherCascade() {
  const f = useLoop(4, 720);
  const filled = f >= 2;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex gap-1.5">
        {[
          { n: 7, fixed: '' },
          { n: 3, fixed: 'Y' },
          { n: 7, fixed: '' },
          { n: 9, fixed: 'S' },
        ].map((c, i) => {
          const is7 = c.n === 7;
          return (
            <div
              key={i}
              className={cn(
                'relative grid h-11 w-11 place-items-center rounded-lg border-2 border-ink font-display text-lg font-black transition-all duration-300',
                is7
                  ? filled
                    ? 'scale-105 bg-kelly text-on-kelly shadow-print-sm'
                    : 'bg-sun text-on-sun'
                  : 'bg-card text-ink'
              )}
            >
              <span className="absolute left-1 top-0.5 font-sans text-[0.55rem] font-extrabold opacity-80">{c.n}</span>
              <span className="translate-y-1">{is7 ? (filled ? 'E' : '?') : c.fixed}</span>
            </div>
          );
        })}
      </div>
      <PillTag className={filled ? 'bg-kelly text-on-kelly' : 'bg-card text-ink'}>
        {filled ? 'Typed E once → filled both 7s!' : 'Type a letter on any #7'}
      </PillTag>
    </div>
  );
}

function VisCipherStarters() {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex gap-2">
        {[
          { n: 2, ch: 'A' },
          { n: 8, ch: 'T' },
          { n: 15, ch: 'R' },
        ].map((s) => (
          <div
            key={s.n}
            className="flex items-center gap-1.5 rounded-lg border-2 border-ink bg-kelly px-2.5 py-1.5 font-display text-sm font-black text-on-kelly shadow-print-sm"
          >
            <span className="numeral text-xs opacity-85">#{s.n}</span>
            <span>= {s.ch}</span>
          </div>
        ))}
      </div>
      <span className="text-xs font-bold text-ink-soft">3 starter letters unlock your first crossing words</span>
    </div>
  );
}

/* ── 6. RACK (60s ANAGRAM SPRINT) ────────────────────────────────────────── */

function VisRackTap() {
  const f = useLoop(7, 500);
  const rack = ['P', 'L', 'A', 'N', 'E', 'T'];
  const pickOrder = [0, 1, 2, 3, 4]; // P-L-A-N-E
  const count = Math.min(5, f);
  const picked = pickOrder.slice(0, count);
  const scored = f >= 5;
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-center gap-1.5">
        {Array.from({ length: 5 }, (_, i) => {
          const ch = picked[i] !== undefined ? rack[picked[i]] : undefined;
          return <MiniTile key={i} ch={ch} size={30} state={scored ? 'correct' : ch ? 'filled' : undefined} />;
        })}
        {scored && <PillTag className="bg-kelly text-on-kelly animate-stamp-in">+800</PillTag>}
      </div>
      <div className="flex gap-1.5 rounded-xl border-2 border-ink bg-paper-sunk p-2">
        {rack.map((ch, i) => {
          const used = picked.includes(i);
          return (
            <MiniTile
              key={i}
              ch={ch}
              size={28}
              className={cn('transition-opacity', used && 'opacity-30')}
            />
          );
        })}
      </div>
    </div>
  );
}

function VisRackLadder() {
  const tiers = [
    { len: '3', ex: 'ANT', pts: '+100', w: 'w-14', cls: 'bg-card text-ink' },
    { len: '4', ex: 'PLAN', pts: '+400', w: 'w-24', cls: 'bg-sun text-on-sun' },
    { len: '5', ex: 'PLANE', pts: '+800', w: 'w-32', cls: 'bg-cobalt text-on-cobalt' },
    { len: '6', ex: 'PLANET', pts: '+1,600', w: 'w-44', cls: 'bg-kelly text-on-kelly' },
  ];
  return (
    <div className="flex w-full max-w-[18rem] flex-col gap-1.5">
      {tiers.map((t) => (
        <div key={t.len} className="flex items-center gap-2">
          <span className="w-12 font-display text-[0.7rem] font-black text-ink-soft">{t.ex}</span>
          <div className={cn('flex h-5 items-center justify-end rounded-md border-[1.5px] border-ink px-2 font-display text-[0.68rem] font-black', t.w, t.cls)}>
            {t.pts}
          </div>
        </div>
      ))}
    </div>
  );
}

function VisRackFeedback() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <div className="flex flex-col items-center gap-1 rounded-xl border-2 border-ink bg-card px-3 py-2 shadow-print-sm">
        <div className="flex gap-1">
          {'STAR'.split('').map((c, i) => (
            <MiniTile key={i} ch={c} state="correct" size={22} />
          ))}
        </div>
        <span className="text-[0.68rem] font-black text-kelly">New word · +400</span>
      </div>
      <div className="flex flex-col items-center gap-1 rounded-xl border-2 border-ink bg-card px-3 py-2 shadow-print-sm">
        <div className="flex gap-1">
          {'TAPE'.split('').map((c, i) => (
            <MiniTile key={i} ch={c} state="present" size={22} />
          ))}
        </div>
        <span className="text-[0.68rem] font-black text-[hsl(var(--sun-text))]">Already found</span>
      </div>
    </div>
  );
}

/* ── 7. TRAIL (SWIPEABLE BOGGLE GRID) ────────────────────────────────────── */

const HELP_TRAIL_LETTERS = ['S', 'T', 'A', 'R', 'P', 'O', 'N', 'E', 'L', 'I', 'D', 'S', 'M', 'U', 'C', 'H'];

function VisTrailSwipe() {
  // Diagonal + orthogonal swipe: S(0) -> T(1) -> O(5) -> N(6) -> E(7) = STONE!
  const path = [0, 1, 5, 6, 7];
  const f = useLoop(7, 460);
  const shown = path.slice(0, Math.min(path.length, f + 1));
  const done = f >= 5;
  const tile = 26;
  const gap = 4;
  const side = tile * 4 + gap * 3;
  const center = (i: number) => [(i % 4) * (tile + gap) + tile / 2, Math.floor(i / 4) * (tile + gap) + tile / 2];

  return (
    <div className="flex items-center gap-4">
      <div className="relative rounded-xl border-2 border-ink bg-paper-sunk p-1.5 shadow-print-sm">
        <div className="grid" style={{ gridTemplateColumns: `repeat(4, ${tile}px)`, gap }}>
          {HELP_TRAIL_LETTERS.map((ch, i) => {
            const on = shown.includes(i);
            return (
              <MiniTile
                key={i}
                ch={ch}
                size={tile}
                state={on ? (done ? 'correct' : 'present') : 'filled'}
              />
            );
          })}
        </div>
        {shown.length > 1 && (
          <svg
            className="pointer-events-none absolute left-1.5 top-1.5"
            width={side}
            height={side}
            viewBox={`0 0 ${side} ${side}`}
          >
            <polyline
              points={shown.map((i) => center(i).join(',')).join(' ')}
              fill="none"
              stroke={done ? 'hsl(var(--kelly))' : 'hsl(var(--cobalt))'}
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.7"
            />
          </svg>
        )}
      </div>
      <div className="flex flex-col items-start gap-1.5">
        <span className="font-display text-lg font-black tracking-wider">
          {shown.map((i) => HELP_TRAIL_LETTERS[i]).join('')}
        </span>
        <PillTag className={done ? 'bg-kelly text-on-kelly' : 'bg-cobalt text-on-cobalt'}>
          {done ? 'Release · +800' : 'Slide & diagonals OK'}
        </PillTag>
      </div>
    </div>
  );
}

function VisTrailBacktrack() {
  const f = useLoop(4, 680);
  const word = f === 0 ? 'ST' : f === 1 ? 'STO' : f === 2 ? 'ST' : 'STA';
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex gap-1.5">
        {word.split('').map((c, i) => (
          <MiniTile key={i} ch={c} size={32} state={f === 3 ? 'correct' : 'filled'} />
        ))}
      </div>
      <PillTag className={f === 2 ? 'bg-sun text-on-sun' : 'bg-card text-ink'}>
        {f === 2 ? '↩ Backtracked 1 tile!' : 'Slide back onto the last tile to undo'}
      </PillTag>
    </div>
  );
}

function VisTrailScoring() {
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-card px-4 py-3 shadow-print-sm">
      <Clock className="h-7 w-7 shrink-0 text-kelly" />
      <div className="space-y-1 text-xs font-bold">
        <p className="font-display text-sm font-black">80 Seconds · No Reuse</p>
        <p className="text-ink-soft">Green = new word (+pts) · Amber = already found</p>
      </div>
    </div>
  );
}

/* ── 8. SPLICE (SLIDING TILE WORD SURGERY) ───────────────────────────────── */

function VisSpliceDrag() {
  const f = useLoop(5, 650);
  const lifted = f === 1 || f === 2;
  const snapped = f >= 3;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-20 w-56 rounded-xl border-2 border-ink bg-paper-sunk shadow-inner">
        {/* Static block PL */}
        <div className="absolute left-5 top-5 flex">
          <MiniTile ch="P" size={34} state={snapped ? 'correct' : 'filled'} />
          <MiniTile ch="L" size={34} state={snapped ? 'correct' : 'filled'} />
        </div>
        {/* Ghost preview */}
        {lifted && (
          <div className="absolute left-[88px] top-5 flex h-[34px] w-[68px] items-center justify-center rounded-md border-2 border-dashed border-kelly bg-kelly/20 text-[0.6rem] font-black text-kelly">
            SNAP
          </div>
        )}
        {/* Dragged block AY */}
        <div
          className="absolute top-5 flex transition-all duration-500 ease-out"
          style={{
            left: snapped ? 88 : lifted ? 108 : 134,
            transform: lifted ? 'translateY(-10px) scale(1.08) rotate(-3deg)' : 'none',
          }}
        >
          <MiniTile ch="A" size={34} state={snapped ? 'correct' : 'filled'} />
          <MiniTile ch="Y" size={34} state={snapped ? 'correct' : 'filled'} />
        </div>
      </div>
      <PillTag className={snapped ? 'bg-kelly text-on-kelly' : 'bg-cobalt text-on-cobalt'}>
        {snapped ? 'PLAY! +400' : 'Drag & snap next to another block'}
      </PillTag>
    </div>
  );
}

function VisSpliceCross() {
  return (
    <div className="flex items-center gap-4">
      <div className="grid grid-cols-4 gap-1 rounded-xl border-2 border-ink bg-paper-sunk p-2 shadow-print-sm">
        {['P', 'L', 'A', 'Y', '', '', 'R', '', '', '', 'T', ''].map((ch, i) =>
          ch ? (
            <MiniTile key={i} ch={ch} size={24} state="correct" />
          ) : (
            <span key={i} className="h-6 w-6" />
          )
        )}
      </div>
      <div className="space-y-1 text-left">
        <PillTag className="bg-kelly text-on-kelly">PLAY + ART</PillTag>
        <p className="max-w-[8rem] text-xs font-bold leading-snug text-ink-soft">
          Both Across &amp; Down words score together on one drop!
        </p>
      </div>
    </div>
  );
}

function VisSpliceColors() {
  return (
    <div className="grid w-full max-w-[18.5rem] grid-cols-2 gap-2.5">
      <div className="flex flex-col items-center gap-1.5 rounded-xl border-2 border-ink bg-card p-2.5 text-center shadow-print-sm">
        <div className="flex gap-0.5">
          {'NEW'.split('').map((c, i) => (
            <MiniTile key={i} ch={c} state="correct" size={24} />
          ))}
        </div>
        <span className="font-display text-xs font-black text-kelly">Green = Just Scored!</span>
        <span className="text-[0.65rem] font-semibold text-ink-soft">Fresh word earns points</span>
      </div>
      <div className="flex flex-col items-center gap-1.5 rounded-xl border-2 border-ink bg-card p-2.5 text-center shadow-print-sm">
        <div className="flex gap-0.5">
          {'OLD'.split('').map((c, i) => (
            <MiniTile key={i} ch={c} state="present" size={24} />
          ))}
        </div>
        <span className="font-display text-xs font-black text-[hsl(var(--sun-text))]">Amber ✓ = Claimed</span>
        <span className="text-[0.65rem] font-semibold text-ink-soft">Already scored — rearrange!</span>
      </div>
    </div>
  );
}

/* ── 9. HEADLINES (4×4 CONNECTIONS) ──────────────────────────────────────── */

function VisConnectionsSelect() {
  const f = useLoop(5, 620);
  const picked = f === 0 ? [0] : f === 1 ? [0, 1] : f === 2 ? [0, 1, 2] : [0, 1, 2, 3];
  const solved = f >= 4;
  const words = ['LATTE', 'MOCHA', 'ESPRESSO', 'CORTADO'];
  return (
    <div className="flex w-full max-w-[18.5rem] flex-col gap-2">
      {solved ? (
        <div className="game-band-0 animate-stamp-in rounded-xl border-2 px-3 py-3 text-center shadow-print-sm">
          <div className="font-display text-xs font-black uppercase tracking-wider">Coffee Orders</div>
          <div className="mt-0.5 text-[0.7rem] font-bold">LATTE · MOCHA · ESPRESSO · CORTADO</div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          {words.map((w, i) => {
            const on = picked.includes(i);
            return (
              <div
                key={w}
                className={cn(
                  'rounded-lg border-2 border-ink px-2 py-2 text-center font-display text-xs font-black transition-all',
                  on ? 'scale-[1.03] bg-ink text-paper shadow-print-sm' : 'bg-card text-ink'
                )}
              >
                {w}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function VisConnectionsMistakes() {
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="rounded-xl border-2 border-ink bg-sun px-4 py-2 font-display text-sm font-black text-on-sun shadow-print-sm">
        “One away…” (3 of 4 right!)
      </div>
      <div className="flex items-center gap-2 rounded-lg border-[1.5px] border-ink bg-card px-3 py-1.5 text-xs font-extrabold">
        <span>Mistakes left:</span>
        <span className="flex gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={cn(
                'h-3 w-3 rounded-full border-[1.5px] border-ink',
                i < 3 ? 'bg-ink' : 'bg-transparent opacity-40'
              )}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

function VisConnectionsTiers() {
  const tiers = [
    { cls: 'game-band-0', label: 'Yellow · Straightforward' },
    { cls: 'game-band-1', label: 'Green · Clever link' },
    { cls: 'game-band-2', label: 'Blue · Tricky' },
    { cls: 'game-band-3', label: 'Purple · Wordplay' },
  ];
  return (
    <div className="flex w-full max-w-[16.5rem] flex-col gap-1.5">
      {tiers.map((t) => (
        <div key={t.label} className={cn('rounded-lg border-[1.5px] px-3 py-1 text-center font-display text-[0.72rem] font-black', t.cls)}>
          {t.label}
        </div>
      ))}
    </div>
  );
}

/* ── 10. REDACTED (TABOO) ────────────────────────────────────────────────── */

function VisTabooCard() {
  return (
    <div className="flex items-center gap-3.5">
      <div className="flex w-40 flex-col gap-1.5 rounded-xl border-2 border-ink bg-card p-2.5 shadow-print-sm">
        <div className="rounded-md border-[1.5px] border-ink bg-sun px-2 py-1 text-center font-display text-sm font-black tracking-wide text-on-sun">
          BRUNCH
        </div>
        {['BREAKFAST', 'LUNCH', 'EGGS', 'SUNDAY', 'MIMOSA'].map((w) => (
          <div
            key={w}
            className="flex items-center justify-between rounded bg-ink px-2 py-0.5 font-display text-[0.62rem] font-black text-paper/90"
          >
            <span className="line-through decoration-tomato decoration-2">{w}</span>
            <span className="text-[0.55rem] text-tomato">✕</span>
          </div>
        ))}
      </div>
      <div className="max-w-[7.5rem] space-y-1.5">
        <PillTag className="bg-kelly text-on-kelly">Say: “Midday pancakes”</PillTag>
        <p className="text-[0.7rem] font-bold text-ink-soft">Never say the word or any of the 5 redacted words!</p>
      </div>
    </div>
  );
}

function VisTabooActions() {
  const f = useLoop(3, 850);
  const actions = [
    { label: '✓ Got it', sub: '+1 pt', cls: 'bg-kelly text-on-kelly' },
    { label: '✕ Buzzer', sub: '−1 pt', cls: 'bg-tomato text-on-tomato' },
    { label: '→ Skip', sub: 'Next card', cls: 'bg-card text-ink' },
  ];
  return (
    <div className="grid w-full max-w-[18.5rem] grid-cols-3 gap-2">
      {actions.map((a, i) => (
        <div
          key={a.label}
          className={cn(
            'flex flex-col items-center gap-1 rounded-xl border-2 border-ink px-2 py-2.5 text-center transition-transform',
            a.cls,
            f === i && '-translate-y-1 shadow-print-sm'
          )}
        >
          <span className="font-display text-xs font-black">{a.label}</span>
          <span className="text-[0.65rem] font-bold opacity-85">{a.sub}</span>
        </div>
      ))}
    </div>
  );
}

function VisTabooOvertime() {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-card px-4 py-2.5 shadow-print-sm">
        <span className="font-display text-lg font-black text-cobalt">Team A · 9</span>
        <span className="text-xs font-black text-ink-soft">vs</span>
        <span className="font-display text-lg font-black text-pink">Team B · 9</span>
      </div>
      <PillTag className="bg-tomato text-on-tomato">
        <Zap className="h-3 w-3" /> Ties trigger Sudden Death Overtime!
      </PillTag>
    </div>
  );
}

/* ── 11. DIAL IN (WAVELENGTH) ────────────────────────────────────────────── */

function VisWaveTarget() {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg viewBox="0 0 200 106" className="h-28 w-52">
        <path d="M16 96 A84 84 0 0 1 184 96 Z" fill="hsl(var(--paper-raised))" stroke="hsl(var(--ink))" strokeWidth="3.5" />
        <path d="M100 96 L124 16 A84 84 0 0 1 171 53 Z" fill="hsl(var(--sun))" />
        <path d="M100 96 L133 20 A84 84 0 0 1 163 44 Z" fill="hsl(var(--cobalt))" />
        <path d="M100 96 L142 25 A84 84 0 0 1 154 35 Z" fill="hsl(var(--kelly))" />
        <line x1="10" y1="96" x2="190" y2="96" stroke="hsl(var(--ink))" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="100" cy="96" r="10" fill="hsl(var(--ink))" />
      </svg>
      <div className="flex w-48 items-center justify-between text-xs font-black uppercase">
        <span className="text-cobalt">Cold</span>
        <PillTag className="bg-sun text-on-sun">Psychic sees target</PillTag>
        <span className="text-pink">Hot</span>
      </div>
    </div>
  );
}

function VisWaveDial() {
  const f = useLoop(5, 620);
  const angles = [-42, -10, 22, 34, 34];
  const angle = angles[f];
  const rad = ((angle - 90) * Math.PI) / 180;
  const nx = 100 + Math.cos(rad) * 66;
  const ny = 96 + Math.sin(rad) * 66;
  const revealed = f >= 3;
  return (
    <div className="flex flex-col items-center gap-1">
      <PillTag className="bg-card text-ink">Clue: “Cozy fireplace”</PillTag>
      <svg viewBox="0 0 200 106" className="h-24 w-48">
        <path d="M16 96 A84 84 0 0 1 184 96 Z" fill="hsl(var(--paper-raised))" stroke="hsl(var(--ink))" strokeWidth="3.5" />
        {revealed && (
          <>
            <path d="M100 96 L124 16 A84 84 0 0 1 171 53 Z" fill="hsl(var(--sun))" />
            <path d="M100 96 L133 20 A84 84 0 0 1 163 44 Z" fill="hsl(var(--cobalt))" />
            <path d="M100 96 L142 25 A84 84 0 0 1 154 35 Z" fill="hsl(var(--kelly))" />
          </>
        )}
        <line x1="100" y1="96" x2={nx} y2={ny} stroke="hsl(var(--tomato))" strokeWidth="5" strokeLinecap="round" />
        <circle cx={nx} cy={ny} r="6" fill="hsl(var(--tomato))" stroke="hsl(var(--ink))" strokeWidth="2" />
        <circle cx="100" cy="96" r="10" fill="hsl(var(--ink))" />
      </svg>
    </div>
  );
}

function VisWaveScoring() {
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex gap-2">
        <PillTag className="bg-kelly text-on-kelly px-3 py-1">Bullseye +4</PillTag>
        <PillTag className="bg-cobalt text-on-cobalt px-3 py-1">Close +3</PillTag>
        <PillTag className="bg-sun text-on-sun px-3 py-1">Edge +2</PillTag>
      </div>
      <span className="text-xs font-bold text-ink-soft">
        Opposing team can call Left or Right for a +1 steal!
      </span>
    </div>
  );
}

/* ── 12. PRESS DESK (5×5 SPYMASTER) ──────────────────────────────────────── */

function VisSpyKeycard() {
  const cells = [
    { w: 'WAVE', c: 'bg-cobalt text-on-cobalt' },
    { w: 'DESK', c: 'bg-paper-sunk text-ink-soft' },
    { w: 'ROSE', c: 'bg-pink text-on-pink' },
    { w: 'SHIP', c: 'bg-cobalt text-on-cobalt' },
    { w: 'BOMB', c: 'bg-tomato text-on-tomato' },
    { w: 'CORAL', c: 'bg-cobalt text-on-cobalt' },
  ];
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="grid grid-cols-3 gap-1.5 rounded-xl border-2 border-ink bg-card p-2 shadow-print-sm">
        {cells.map((cell) => (
          <span
            key={cell.w}
            className={cn('rounded-md border-[1.5px] border-ink px-2.5 py-1.5 text-center font-display text-[0.68rem] font-black', cell.c)}
          >
            {cell.w}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-1.5 text-[0.65rem] font-black">
        <span className="text-cobalt">■ Cobalt</span>
        <span className="text-pink">■ Pink</span>
        <span className="text-ink-soft">■ Neutral</span>
        <span className="text-tomato">✕ Retraction</span>
      </div>
    </div>
  );
}

function VisSpyClue() {
  const f = useLoop(4, 700);
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-center gap-2 rounded-xl border-2 border-ink bg-cobalt px-4 py-2 font-display text-base font-black text-on-cobalt shadow-print-sm">
        <span>OCEAN</span>
        <span className="grid h-6 w-6 place-items-center rounded-md border-[1.5px] border-ink bg-paper text-sm text-ink">
          3
        </span>
      </div>
      <div className="flex gap-1.5">
        {['WAVE', 'SHIP', 'CORAL'].map((w, i) => (
          <span
            key={w}
            className={cn(
              'rounded-lg border-2 border-ink px-2.5 py-1 font-display text-xs font-black transition-all',
              f > i ? 'bg-cobalt text-on-cobalt shadow-print-sm' : 'bg-card text-ink'
            )}
          >
            {w} {f > i ? '✓' : ''}
          </span>
        ))}
      </div>
    </div>
  );
}

function VisSpyDanger() {
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-tomato px-4 py-3 text-on-tomato shadow-print-sm">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border-2 border-ink bg-ink font-display text-xl font-black text-paper">
        ✕
      </span>
      <div className="text-left">
        <div className="font-display text-sm font-black uppercase">The Retraction Card</div>
        <div className="text-xs font-semibold opacity-95">Tapping this one card ends the match instantly!</div>
      </div>
    </div>
  );
}

/* ── 13. HOT TYPE (WORD BOMB) ────────────────────────────────────────────── */

function VisBombType() {
  const f = useLoop(6, 520);
  const word = 'STRONG';
  const shown = word.slice(0, Math.min(6, f + 2));
  const ok = f >= 4;
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-center gap-3">
        <span className="rounded-xl border-2 border-ink bg-ink px-3.5 py-1.5 font-display text-lg font-black tracking-[0.22em] text-paper shadow-[3px_3px_0_hsl(var(--tomato))]">
          STR
        </span>
        <span className="font-display text-lg font-black text-ink-soft">→</span>
        <span
          className={cn(
            'rounded-xl border-2 border-ink px-3 py-1.5 font-display text-base font-black tracking-wider transition-colors',
            ok ? 'bg-kelly text-on-kelly shadow-print-sm' : 'bg-card text-ink'
          )}
        >
          {shown}
        </span>
      </div>
      <div className="h-3 w-48 overflow-hidden rounded-full border-2 border-ink bg-card">
        <div
          className={cn('h-full transition-all duration-300', ok ? 'bg-kelly' : 'bg-tomato')}
          style={{ width: ok ? '100%' : `${Math.max(18, 90 - f * 18)}%` }}
        />
      </div>
    </div>
  );
}

function VisBombFuse() {
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-card px-4 py-3 shadow-print-sm">
      <Flame className="h-8 w-8 shrink-0 text-tomato" />
      <div className="text-left">
        <div className="font-display text-sm font-black">Fuse shrinks −450ms every pass</div>
        <div className="mt-0.5 text-xs font-semibold text-ink-soft">
          No repeated words. Time out = lose 1 heart!
        </div>
      </div>
    </div>
  );
}

function VisBombAlphabet() {
  const f = useLoop(4, 650);
  const letters = 'ABCDEFGHIJKLMNOPQRST'.split('');
  const lit = 14 + f * 2;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="grid grid-cols-10 gap-1 rounded-xl border-2 border-ink bg-card p-2 shadow-print-sm">
        {letters.map((ch, i) => (
          <span
            key={ch}
            className={cn(
              'grid h-5 w-5 place-items-center rounded text-[0.6rem] font-black transition-colors',
              i < lit ? 'bg-kelly text-on-kelly' : 'bg-paper-sunk text-ink-soft'
            )}
          >
            {ch}
          </span>
        ))}
      </div>
      <PillTag className="bg-tomato text-on-tomato">
        <Heart className="h-3 w-3 fill-current" /> Clear all 20 → +1 Heart &amp; +300!
      </PillTag>
    </div>
  );
}

/* ── 14. IMPOSTER ────────────────────────────────────────────────────────── */

function VisImposterRoles() {
  const f = useLoop(4, 780);
  const reveal = f >= 2;
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-24 w-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-ink bg-card p-2 text-center shadow-print-sm">
        <span className="text-[0.58rem] font-black uppercase text-ink-soft">Crew</span>
        <span className="font-display text-sm font-black text-kelly">COFFEE</span>
      </div>
      <div
        className={cn(
          'flex h-28 w-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-ink p-2 text-center shadow-print transition-all duration-300',
          reveal ? '-rotate-3 bg-tomato text-on-tomato' : 'bg-sun text-on-sun'
        )}
      >
        <span className="text-[0.58rem] font-black uppercase">Imposter</span>
        <span className="font-display text-xl font-black">{reveal ? 'BLUFF!' : '???'}</span>
      </div>
      <div className="flex h-24 w-20 flex-col items-center justify-center gap-1 rounded-xl border-2 border-ink bg-card p-2 text-center shadow-print-sm">
        <span className="text-[0.58rem] font-black uppercase text-ink-soft">Crew</span>
        <span className="font-display text-sm font-black text-kelly">COFFEE</span>
      </div>
    </div>
  );
}

function VisImposterClues() {
  return (
    <div className="flex w-full max-w-[18.5rem] flex-col gap-1.5">
      <div className="flex items-center justify-between rounded-xl border-2 border-ink bg-card px-3 py-1.5 text-xs font-extrabold shadow-print-sm">
        <span>Maya</span>
        <span className="text-cobalt">“Morning ritual”</span>
      </div>
      <div className="flex items-center justify-between rounded-xl border-2 border-ink bg-card px-3 py-1.5 text-xs font-extrabold shadow-print-sm">
        <span>Leo</span>
        <span className="text-kelly">“Roasted beans”</span>
      </div>
      <div className="flex items-center justify-between rounded-xl border-2 border-tomato bg-tomato/15 px-3 py-1.5 text-xs font-extrabold">
        <span className="text-tomato">Sam (Imposter?)</span>
        <span className="text-tomato">“Uhh… liquid?”</span>
      </div>
    </div>
  );
}

function VisImposterVote() {
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-card px-4 py-3 shadow-print-sm">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-ink bg-tomato text-on-tomato">
        <Vote className="h-5 w-5" />
      </span>
      <div className="text-left">
        <div className="font-display text-sm font-black">Vote out the Imposter</div>
        <div className="text-xs font-semibold text-ink-soft">
          Caught imposters get 1 last shot to guess the secret word!
        </div>
      </div>
    </div>
  );
}

/* ── 15. TWENTY-ONE (5-LETTER WORD) ──────────────────────────────────────── */

function VisAsksLettersHidden() {
  const f = useLoop(4, 720);
  const states = ['?????', 'S????', 'S?O??', 'SMOKE'];
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex gap-1.5">
        {states[f].split('').map((ch, i) => (
          <MiniTile key={i} ch={ch} size={34} state={ch === '?' ? undefined : f === 3 ? 'correct' : 'present'} />
        ))}
      </div>
      <PillTag className="bg-pink text-on-pink">21 Questions to deduce the word</PillTag>
    </div>
  );
}

function VisAsksLettersQA() {
  return (
    <div className="flex w-full max-w-[18rem] flex-col gap-2">
      <div className="self-start rounded-2xl rounded-bl-sm border-2 border-ink bg-card px-3 py-1.5 text-xs font-extrabold shadow-print-sm">
        “Does it contain the letter E?”
      </div>
      <div className="self-end rounded-2xl rounded-br-sm border-2 border-ink bg-kelly px-3 py-1.5 text-xs font-extrabold text-on-kelly shadow-print-sm">
        “Yes — 1 time (at the end!)”
      </div>
    </div>
  );
}

function VisAsksBudget() {
  const f = useLoop(5, 620);
  return (
    <div className="flex items-center gap-4 rounded-xl border-2 border-ink bg-card px-5 py-3 shadow-print-sm">
      <span className="numeral font-display text-4xl font-black text-pink">{21 - f}</span>
      <div className="text-left">
        <div className="font-display text-sm font-black">Questions Remaining</div>
        <div className="text-xs font-semibold text-ink-soft">Every question &amp; word guess costs 1</div>
      </div>
    </div>
  );
}

/* ── 16. TWENTY-ONE (ANYTHING DUEL) ──────────────────────────────────────── */

function VisAsksOpenDice() {
  const f = useLoop(4, 720);
  const rolled = f >= 2;
  return (
    <div className="flex items-center gap-3.5">
      <div className="flex flex-col items-center gap-1">
        <span className={cn('grid h-12 w-12 place-items-center rounded-xl border-2 border-ink font-display text-xl font-black shadow-print-sm transition-transform', rolled ? 'bg-kelly text-on-kelly scale-110' : 'bg-card text-ink rotate-6')}>
          {rolled ? '6' : <Dices className="h-6 w-6" />}
        </span>
        <span className="text-[0.65rem] font-black text-ink-soft">You</span>
      </div>
      <PillTag className={rolled ? 'bg-kelly text-on-kelly' : 'bg-sun text-on-sun'}>
        {rolled ? 'Center Showdown!' : 'Roll to set turn'}
      </PillTag>
      <div className="flex flex-col items-center gap-1">
        <span className={cn('grid h-12 w-12 place-items-center rounded-xl border-2 border-ink font-display text-xl font-black shadow-print-sm', rolled ? 'bg-card text-ink opacity-75' : 'bg-card text-ink -rotate-6')}>
          {rolled ? '3' : <Dices className="h-6 w-6" />}
        </span>
        <span className="text-[0.65rem] font-black text-ink-soft">Friend</span>
      </div>
    </div>
  );
}

function VisAsksOpenChat() {
  return (
    <div className="flex w-full max-w-[18.5rem] flex-col gap-1.5">
      <div className="flex items-center gap-1.5 self-start rounded-2xl rounded-bl-sm border-2 border-ink bg-card px-3 py-1.5 text-xs font-extrabold shadow-print-sm">
        <Lock className="h-3.5 w-3.5 text-pink" />
        <span>“Can it fit in a backpack?”</span>
      </div>
      <div className="self-end rounded-2xl rounded-br-sm border-2 border-ink bg-cobalt px-3 py-1.5 text-xs font-extrabold text-on-cobalt shadow-print-sm">
        “No — way bigger!”
      </div>
    </div>
  );
}

function VisAsksOpenGuess() {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-2xl border-2 border-ink bg-gradient-to-r from-pink via-cobalt to-kelly px-4 py-2 font-display text-sm font-black text-white shadow-print-sm">
        ★ Official Guess: “Eiffel Tower”
      </div>
      <span className="text-xs font-bold text-ink-soft">Use the Guess toggle to submit your final call!</span>
    </div>
  );
}

/* ── 17. POP PRESS (TRIVIA QUIZ) ─────────────────────────────────────────── */

function VisQuizSpeed() {
  const f = useLoop(4, 650);
  const picked = f >= 2;
  return (
    <div className="w-full max-w-[18rem] space-y-2">
      <div className="h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-ink bg-card">
        <div className="h-full bg-pink transition-all duration-300" style={{ width: `${Math.max(25, 95 - f * 20)}%` }} />
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {['A. Synth', 'B. Daft Punk', 'C. Gorillaz', 'D. Phoenix'].map((opt, i) => (
          <div
            key={opt}
            className={cn(
              'rounded-lg border-2 border-ink px-2.5 py-1.5 text-xs font-extrabold transition-colors',
              picked && i === 1 ? 'bg-kelly text-on-kelly shadow-print-sm' : 'bg-card text-ink'
            )}
          >
            {opt} {picked && i === 1 ? '✓' : ''}
          </div>
        ))}
      </div>
    </div>
  );
}

function VisQuizInkBlot() {
  const f = useLoop(4, 700);
  const blotted = f >= 2;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="grid w-56 grid-cols-2 gap-1.5">
        {['A', 'B', 'C', 'D'].map((opt, i) => {
          const out = blotted && (i === 0 || i === 3);
          return (
            <div
              key={opt}
              className={cn(
                'rounded-lg border-2 border-ink py-2 text-center font-display text-xs font-black transition-all',
                out ? 'bg-ink text-paper/35 line-through' : 'bg-card text-ink'
              )}
            >
              Option {opt}
            </div>
          );
        })}
      </div>
      <PillTag className="bg-pink text-on-pink">
        <Sparkles className="h-3 w-3" /> 50/50 Ink Blot removes 2 wrong choices!
      </PillTag>
    </div>
  );
}

function VisQuizFinal() {
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-sun px-4 py-3 text-on-sun shadow-print-sm">
      <span className="font-display text-3xl font-black">2×</span>
      <div className="text-left">
        <div className="font-display text-sm font-black">Final Edition Wager</div>
        <div className="text-xs font-bold opacity-90">Double points on the last question (−150 if wrong)</div>
      </div>
    </div>
  );
}

/* ── 18. FLAG DASH ───────────────────────────────────────────────────────── */

function VisFlagChoices() {
  const f = useLoop(4, 720);
  const flags = [
    { src: '/flags/jp.svg', name: 'Japan' },
    { src: '/flags/br.svg', name: 'Brazil' },
  ];
  const cur = flags[Math.floor(f / 2)];
  const hit = f % 2 === 1;
  return (
    <div className="flex items-center gap-4">
      <div className="overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cur.src} alt="" className="block h-16 w-24 object-cover" draggable={false} />
      </div>
      <div className="flex flex-col gap-1.5">
        <PillTag className={hit ? 'bg-kelly text-on-kelly' : 'bg-card text-ink'}>
          {hit ? `${cur.name} ✓` : 'Tap or Type'}
        </PillTag>
        <span className="text-[0.68rem] font-bold text-ink-soft">4 Choices or Type It</span>
      </div>
    </div>
  );
}

function VisFlagStreak() {
  return (
    <div className="flex items-center gap-3">
      <div className="rounded-xl border-2 border-ink bg-cobalt px-3.5 py-2 text-center text-on-cobalt shadow-print-sm">
        <div className="font-display text-lg font-black">×3</div>
        <div className="text-[0.62rem] font-bold uppercase">Streak</div>
      </div>
      <div className="rounded-xl border-2 border-ink bg-kelly px-3.5 py-2 text-center text-on-kelly shadow-print-sm">
        <div className="font-display text-lg font-black">+180</div>
        <div className="text-[0.62rem] font-bold uppercase">Speed</div>
      </div>
    </div>
  );
}

function VisFlagModes() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <PillTag className="bg-cobalt text-on-cobalt px-2.5 py-1">10-Flag Sprint</PillTag>
      <PillTag className="bg-tomato text-on-tomato px-2.5 py-1">
        <Heart className="h-3 w-3 fill-current" /> Endless 3-Hearts
      </PillTag>
      <PillTag className="bg-sun text-on-sun px-2.5 py-1">1v1 &amp; Bot Duel</PillTag>
    </div>
  );
}

/* ── 19. BORDERLINE (COUNTRY OUTLINE) ────────────────────────────────────── */

function VisOutlineShape() {
  const f = useLoop(4, 720);
  const solved = f >= 2;
  return (
    <div className="flex items-center gap-4">
      <div className="grid h-24 w-28 place-items-center rounded-xl border-2 border-ink bg-card p-2 shadow-print-sm">
        <svg viewBox="0 0 64 56" className={cn('h-14 w-20 stroke-ink transition-colors duration-300', solved ? 'fill-kelly' : 'fill-ink/25')} strokeWidth="2.2">
          <path d="M18 6 L34 9 L44 6 L54 16 L47 26 L53 38 L42 46 L34 50 L27 42 L15 44 L11 33 L18 25 L12 14 Z" />
        </svg>
        <div className="flex gap-0.5 text-[0.58rem] font-black tracking-widest">
          {(solved ? 'FRANCE' : '______').split('').map((c, i) => (
            <span key={i} className="grid h-3.5 w-3.5 place-items-center rounded-[2px] border border-ink bg-paper">
              {c}
            </span>
          ))}
        </div>
      </div>
      <div className="space-y-1.5 text-left">
        <PillTag className={solved ? 'bg-kelly text-on-kelly' : 'bg-card text-ink'}>
          {solved ? 'France ✓' : 'Free Letter Blanks'}
        </PillTag>
        <p className="max-w-[8.5rem] text-[0.7rem] font-bold text-ink-soft">
          Hints unlock Region → Capital → One Neighbor
        </p>
      </div>
    </div>
  );
}

function VisOutlineCompass() {
  const guesses = [
    { name: 'Spain', km: '1,050 km', dir: '↗ NE', pct: 74, cls: 'bg-sun text-on-sun' },
    { name: 'Belgium', km: '260 km', dir: '↙ SW', pct: 94, cls: 'bg-kelly text-on-kelly' },
  ];
  return (
    <div className="flex w-full max-w-[18.5rem] flex-col gap-1.5">
      {guesses.map((g) => (
        <div
          key={g.name}
          className="flex items-center justify-between gap-2 rounded-xl border-2 border-ink bg-card px-3 py-1.5 text-xs font-extrabold shadow-print-sm"
        >
          <span>{g.name}</span>
          <span className="numeral text-ink-soft">{g.km}</span>
          <span className={cn('rounded-md border-[1.5px] border-ink px-1.5 py-0.5 text-[0.68rem] font-black', g.cls)}>
            {g.dir} · {g.pct}%
          </span>
        </div>
      ))}
    </div>
  );
}

function VisOutlineModes() {
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-card px-4 py-3 shadow-print-sm">
      <Compass className="h-8 w-8 shrink-0 text-kelly" />
      <div className="text-left">
        <div className="font-display text-sm font-black">6 Guesses · Skip Anytime</div>
        <div className="text-xs font-semibold text-ink-soft">Iconic, Standard &amp; Full · Daily, Endless, 1v1</div>
      </div>
    </div>
  );
}

/* ── 20. ATLAS SPIN (BORDERLESS 2-COLOR GLOBE) ───────────────────────────── */

function VisAtlasGlobe() {
  const f = useLoop(4, 700);
  const locked = f >= 2;
  return (
    <div className="flex items-center gap-4">
      <div className="relative grid h-24 w-24 place-items-center rounded-full border-2 border-ink bg-cobalt/20 shadow-print-sm">
        <Globe2 className={cn('h-16 w-16 transition-transform duration-500', locked ? 'text-kelly scale-105' : 'text-cobalt')} strokeWidth={1.6} />
        <span className={cn('absolute right-5 top-6 grid h-6 w-6 place-items-center rounded-full border-2 border-ink text-[0.65rem] font-black', locked ? 'bg-sun text-on-sun' : 'bg-tomato text-on-tomato')}>
          {locked ? '★' : '•'}
        </span>
      </div>
      <div className="space-y-1.5 text-left">
        <PillTag className={locked ? 'bg-kelly text-on-kelly' : 'bg-cobalt text-on-cobalt'}>
          {locked ? 'Inside border! +1,000' : 'Zero border lines'}
        </PillTag>
        <p className="max-w-[8.5rem] text-[0.7rem] font-bold text-ink-soft">
          Drag to spin, pinch to zoom, tap to drop your pin
        </p>
      </div>
    </div>
  );
}

function VisAtlasCapitalBonus() {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex items-center gap-2 rounded-xl border-2 border-ink bg-sun px-4 py-2 text-on-sun shadow-print-sm">
        <Star className="h-5 w-5 fill-current" />
        <span className="font-display text-sm font-black">+150 Capital Pin Bonus</span>
      </div>
      <span className="text-xs font-bold text-ink-soft">Land near the capital in Spot mode for extra points — fair, never OP!</span>
    </div>
  );
}

function VisAtlasModes() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <PillTag className="bg-cobalt text-on-cobalt px-2.5 py-1">Spot the Country</PillTag>
      <PillTag className="bg-sun text-on-sun px-2.5 py-1">Capitals Mode</PillTag>
      <PillTag className="bg-kelly text-on-kelly px-2.5 py-1">Shared-Globe 1v1</PillTag>
    </div>
  );
}

/* ── 21. ROOTLINE (ETYMOLOGY) ────────────────────────────────────────────── */

function VisEtyAlchemy() {
  const f = useLoop(4, 720);
  const solved = f >= 2;
  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex items-center gap-2">
        <span className="rounded-lg border-2 border-ink bg-sun px-2.5 py-1 font-display text-xs font-black text-on-sun shadow-print-sm">
          tele- (far)
        </span>
        <span className="font-black">+</span>
        <span className="rounded-lg border-2 border-ink bg-cobalt px-2.5 py-1 font-display text-xs font-black text-on-cobalt shadow-print-sm">
          -scope (watch)
        </span>
      </div>
      <PillTag className={solved ? 'bg-kelly text-on-kelly animate-stamp-in' : 'bg-card text-ink'}>
        {solved ? '→ TELESCOPE (Ancient Greek) ✓' : 'Combine the roots!'}
      </PillTag>
    </div>
  );
}

function VisEtyFormats() {
  return (
    <div className="grid w-full max-w-[18.5rem] grid-cols-3 gap-1.5 text-center">
      {[
        { label: 'Alchemy', sub: 'Build the word', cls: 'bg-sun text-on-sun' },
        { label: 'Shift', sub: 'Original meaning', cls: 'bg-cobalt text-on-cobalt' },
        { label: 'Imposter', sub: 'Spot false cousin', cls: 'bg-tomato text-on-tomato' },
      ].map((t) => (
        <div key={t.label} className={cn('rounded-xl border-2 border-ink px-2 py-2 shadow-print-sm', t.cls)}>
          <div className="font-display text-xs font-black">{t.label}</div>
          <div className="mt-0.5 text-[0.62rem] font-bold opacity-90">{t.sub}</div>
        </div>
      ))}
    </div>
  );
}

function VisEtyGreek() {
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-card px-4 py-3 shadow-print-sm">
      <BookOpen className="h-7 w-7 shrink-0 text-sun" />
      <div className="text-left">
        <div className="font-display text-sm font-black">148 Verified Origins · 75 Greek</div>
        <div className="text-xs font-semibold text-ink-soft">Greek Roots, Myth &amp; Stories, Word Cousins &amp; Daily</div>
      </div>
    </div>
  );
}

/* ── 22. FOREIGN PRESS (LANGUAGE ID) ─────────────────────────────────────── */

function VisLangClipping() {
  const f = useLoop(3, 850);
  const samples = [
    { label: 'Café Slip', text: 'Καλημέρα, ένα καφέ παρακαλώ', tag: 'Greek' },
    { label: 'Rail Ticket', text: '次の駅は新宿です', tag: 'Japanese' },
    { label: 'Postcard', text: 'Obrigada pelo café delicioso!', tag: 'Portuguese' },
  ];
  const cur = samples[f];
  return (
    <div className="w-full max-w-[18.5rem] rounded-xl border-2 border-ink bg-card p-3 shadow-print-sm">
      <div className="flex items-center justify-between">
        <PillTag className="bg-pink text-on-pink">{cur.label}</PillTag>
        <span className="text-[0.68rem] font-black text-ink-soft">{cur.tag}</span>
      </div>
      <p className="mt-2 font-display text-base font-extrabold leading-snug">“{cur.text}”</p>
    </div>
  );
}

function VisLangTiers() {
  return (
    <div className="grid w-full max-w-[18.5rem] grid-cols-3 gap-1.5 text-center">
      {[
        { label: 'Scripts', sub: '12 alphabets', cls: 'bg-kelly text-on-kelly' },
        { label: 'Global', sub: '14 everyday', cls: 'bg-sun text-on-sun' },
        { label: 'Cousins', sub: '10 tricky pairs', cls: 'bg-tomato text-on-tomato' },
      ].map((t) => (
        <div key={t.label} className={cn('rounded-xl border-2 border-ink px-2 py-2 shadow-print-sm', t.cls)}>
          <div className="font-display text-xs font-black">{t.label}</div>
          <div className="mt-0.5 text-[0.62rem] font-bold opacity-90">{t.sub}</div>
        </div>
      ))}
    </div>
  );
}

function VisLangHints() {
  return (
    <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-card px-4 py-3 shadow-print-sm">
      <Languages className="h-7 w-7 shrink-0 text-pink" />
      <div className="text-left">
        <div className="font-display text-sm font-black">36 Real Languages · 2 Hints</div>
        <div className="text-xs font-semibold text-ink-soft">2nd snippet (−40) · Family &amp; region (−60) · Sentences or Words</div>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────────────────
 * Master Guide Registry (all 19 modes)
 * ─────────────────────────────────────────────────────────────────────────── */

export const HELP_GUIDES: Record<HowToId, GameHelpGuide> = {
  solo: {
    id: 'solo',
    title: 'Classic Wordle',
    accent: 'pink',
    players: '1 player',
    pace: '6 tries',
    summary: 'Crack the hidden word in six guesses using color-coded letter feedback.',
    variants: [
      { id: 'solo', label: 'Solo & Daily' },
      { id: 'multiplayer', label: '1v1 & Co-op' },
    ],
    slides: [
      {
        title: 'Type a Real Word',
        body: 'Enter any valid dictionary word of the matching length and hit Enter to submit your guess.',
        tip: 'Start with common vowels & consonants like CRANE or SLATE.',
        renderVisual: () => <VisWordleType />,
      },
      {
        title: 'Read the 3 Color Clues',
        body: 'Green means exact letter and spot. Yellow means the letter is in the word elsewhere. Grey means it’s not in the word.',
        tip: 'Keyboard keys automatically color-code as you go.',
        renderVisual: () => <VisWordleColors />,
      },
      {
        title: 'Solve Within 6 Tries',
        body: 'Combine your green locks and yellow moves to nail the secret word before row 6 runs out.',
        tip: 'Fewer guesses earn bigger XP & Daily streaks!',
        renderVisual: () => <VisWordleSolve />,
      },
    ],
  },
  multiplayer: {
    id: 'multiplayer',
    title: 'Multiplayer Wordle',
    accent: 'cobalt',
    players: '2 players',
    pace: 'Turn-based',
    summary: 'Share one secret word with a friend — battle 1v1, climb Ranked ELO, or solve together in Co-op.',
    variants: [
      { id: 'multiplayer', label: '1v1 & Co-op' },
      { id: 'solo', label: 'Solo & Daily' },
    ],
    slides: [
      {
        title: 'Same Secret Word',
        body: 'Both players face the exact same hidden word with standard green, yellow, and grey Wordle clues.',
        tip: 'Invite a friend directly, share a code, or open a public lobby.',
        renderVisual: () => <VisMultiRace />,
      },
      {
        title: 'Versus vs. Co-op',
        body: 'In Versus, race head-to-head to solve first or in fewer guesses. In Co-op, trade turns on one shared board.',
        tip: 'Optional turn clocks keep matches snappy!',
        renderVisual: () => <VisMultiModes />,
      },
      {
        title: 'Best-of Rounds & Ranked',
        body: 'Play 1, 3, or 5-round series. Turn on Ranked Versus to put leaderboard ELO rating on the line.',
        tip: 'Use the in-game banner to see live opponent status.',
        renderVisual: () => <VisMultiRounds />,
      },
    ],
  },
  speed: {
    id: 'speed',
    title: 'Speed Blitz',
    accent: 'tomato',
    players: '1–2 players',
    pace: '3–6 min',
    summary: 'Chain Wordle puzzles back-to-back before your shared clock hits zero.',
    slides: [
      {
        title: 'Solve Words Back-to-Back',
        body: 'As soon as you crack a word, the next one drops straight onto the board. You still get 6 tries per word.',
        tip: 'Pick 3, 4, 5, or 6-letter grids before starting.',
        renderVisual: () => <VisSpeedChain />,
      },
      {
        title: 'Earn Bonus Time Every Solve',
        body: 'Every word you crack adds precious seconds back to your bank — solving in fewer tries awards bigger bonuses.',
        tip: 'A 2-try solve adds way more time than a 6-try save.',
        renderVisual: () => <VisSpeedClock />,
      },
      {
        title: 'Stack Hot Streaks',
        body: 'Chain consecutive solves without missing to multiply your score. Race a friend 1v1 on the exact same word deck!',
        tip: 'Missing a word resets your streak to ×1.',
        renderVisual: () => <VisSpeedStreak />,
      },
    ],
  },
  'crossword-clues': {
    id: 'crossword-clues',
    title: 'Crossword',
    accent: 'cobalt',
    players: '1–2 players',
    pace: 'Time-weighted',
    summary: 'Solve fresh interlocking crossword grids using dictionary clues — faster clean solves score huge.',
    variants: [
      { id: 'crossword-clues', label: 'Dictionary Clues' },
      { id: 'crossword-cipher', label: 'Codeword Cipher' },
    ],
    slides: [
      {
        title: 'Tap Squares & Flip Direction',
        body: 'Tap any cell to type into the highlighted word. Tap the active square again to flip between Across and Down.',
        tip: 'Correct words snap green and lock their crossing letters.',
        renderVisual: () => <VisCrosswordGrid />,
      },
      {
        title: 'Cycle Extra Definitions',
        body: 'Stuck on a dictionary clue? Tap the clue switcher to flip through 2nd or 3rd definitions whenever available.',
        tip: 'Use “All clues” anytime to jump straight to easy words.',
        renderVisual: () => <VisCrosswordDefs />,
      },
      {
        title: 'Time-Weighted 1v1 Race',
        body: 'Every letter awards +150 plus a live speed pool that rewards fast solves. Watch your rival’s progress bar & chat live!',
        tip: 'Clean sweep = +600 bonus · Reveal letter/word = −200.',
        renderVisual: () => <VisCrosswordRace />,
      },
    ],
  },
  'crossword-cipher': {
    id: 'crossword-cipher',
    title: 'Crossword · Codeword',
    accent: 'cobalt',
    players: '1–2 players',
    pace: 'Clue-free cipher',
    summary: 'No written clues — crack a numbered substitution cipher where every number maps to one unique letter.',
    variants: [
      { id: 'crossword-cipher', label: 'Codeword Cipher' },
      { id: 'crossword-clues', label: 'Dictionary Clues' },
    ],
    slides: [
      {
        title: 'Every Number = One Letter',
        body: 'Zero clues! Each number from 1–26 stands for the exact same letter everywhere it appears on the board.',
        tip: 'Look for frequent numbers — they’re often E, A, R, S, or T.',
        renderVisual: () => <VisCipherNumbers />,
      },
      {
        title: 'Fill One, Fill Every Match',
        body: 'Type a letter into any numbered square and watch it instantly cascade into every matching number across the entire grid.',
        tip: 'Made a wrong deduction? Just type over any square to swap all matches.',
        renderVisual: () => <VisCipherCascade />,
      },
      {
        title: 'Use Your 3 Starter Letters',
        body: 'Every board begins with three revealed numbers. Use word patterns and crossings to unlock the full grid cleanly.',
        tip: 'Finish without reveals for a +600 clean sweep bonus!',
        renderVisual: () => <VisCipherStarters />,
      },
    ],
  },
  rack: {
    id: 'rack',
    title: 'Rack',
    accent: 'sun',
    players: '1–2 players',
    pace: '60 seconds',
    summary: 'Tap six shuffled letter tiles to spell as many 3-to-6 letter words as possible in 60 seconds.',
    slides: [
      {
        title: 'Tap Fast to Spell',
        body: 'Tap tiles on the rack to snap them into the word bar, then hit Enter. Tap a used tile again to pull it right back.',
        tip: 'Hit Shuffle anytime to see fresh anagrams jump out!',
        renderVisual: () => <VisRackTap />,
      },
      {
        title: 'Longer Words Score Huge',
        body: 'Words must be at least 3 letters. Every extra letter jumps your points dramatically — one 6-letter word equals sixteen 3-letter words!',
        tip: 'Spot plural -S, -ED, or -ER endings to rack up quick points.',
        renderVisual: () => <VisRackLadder />,
      },
      {
        title: 'Read Instant Color Cues',
        body: 'Green tiles with +pts mean a valid new word. Amber means you already found it — tap any new letter to start fresh instantly.',
        tip: 'Play Solo, Vs Bot, 1v1 Versus, or Co-op!',
        renderVisual: () => <VisRackFeedback />,
      },
    ],
  },
  trail: {
    id: 'trail',
    title: 'Trail',
    accent: 'kelly',
    players: '1–2 players',
    pace: '80 seconds',
    summary: 'Swipe a continuous path through touching letters — including diagonals — to rack up words in 80 seconds.',
    slides: [
      {
        title: 'Slide Through Touching Letters',
        body: 'Press and drag smoothly across adjacent tiles up, down, sideways, or diagonally. Each tile can be used once per word.',
        tip: 'Aim near the center of a tile when cutting diagonally.',
        renderVisual: () => <VisTrailSwipe />,
      },
      {
        title: 'Backtrack & Release to Score',
        body: 'Overshot a letter? Slide right back onto the previous tile to undo it. Lift your finger to lock the word immediately.',
        tip: 'Watch the live badge turn green (+pts) before you lift!',
        renderVisual: () => <VisTrailBacktrack />,
      },
      {
        title: 'Beat the 80-Second Clock',
        body: 'Green highlights new words; Amber marks words you already scored. Chain long 5–7+ letter paths to crush 1v1 opponents!',
        tip: 'Check both directions of a path (e.g., STAR & RATS).',
        renderVisual: () => <VisTrailScoring />,
      },
    ],
  },
  splice: {
    id: 'splice',
    title: 'Splice',
    accent: 'cobalt',
    players: '1–2 players',
    pace: '90 seconds',
    summary: 'Lift and slide letter blocks on the grid so rows and columns snap together into crossing words.',
    slides: [
      {
        title: 'Lift, Drag & Smart-Snap',
        body: 'Hold any letter block to lift it off the board, drag it next to other tiles, and let go — it smart-snaps to the nearest open slot.',
        tip: 'The drop preview turns green when a drop forms a new word!',
        renderVisual: () => <VisSpliceDrag />,
      },
      {
        title: 'Score Across & Down Combos',
        body: 'Every valid 3+ letter horizontal OR vertical run counts. One clever slide can trigger multiple crossing words at once!',
        tip: 'Longer runs and multi-word drops stack huge points.',
        renderVisual: () => <VisSpliceCross />,
      },
      {
        title: 'Green = Fresh · Amber = Claimed',
        body: 'Brand-new words flash vivid Kelly Green and score immediately. Already-found words stay Amber with a ✓ so you never waste time re-making them.',
        tip: 'Break apart Amber words to splice letters into fresh ones!',
        renderVisual: () => <VisSpliceColors />,
      },
    ],
  },
  connections: {
    id: 'connections',
    title: 'Headlines',
    accent: 'cobalt',
    players: '1–2 players',
    pace: '4 mistakes',
    summary: 'Group 16 tricky leads into 4 secret categories of four without falling for red herrings.',
    slides: [
      {
        title: 'Pick 4 Linked Tiles',
        body: 'Tap 4 tiles that share a hidden category or theme, then press Submit. Correct groups lock into a colored headline banner.',
        tip: 'Use Shuffle to break visual traps on the grid.',
        renderVisual: () => <VisConnectionsSelect />,
      },
      {
        title: 'Watch Red Herrings & Mistakes',
        body: 'You only have 4 mistakes. Getting 3 of 4 right pops a “One away…” hint — swap out the sneaky red herring!',
        tip: 'Need a nudge? Hint highlights 2 tiles from the easiest group (−150).',
        renderVisual: () => <VisConnectionsMistakes />,
      },
      {
        title: '4 Difficulty Color Bands',
        body: 'Categories ramp from Yellow (straightforward) to Green, Blue, and Purple (tricky wordplay). Play Daily, Archive, or 1v1!',
        tip: 'Clear all 4 groups with zero mistakes for maximum points.',
        renderVisual: () => <VisConnectionsTiers />,
      },
    ],
  },
  taboo: {
    id: 'taboo',
    title: 'Redacted',
    accent: 'sun',
    players: '2–10 / Pass & Play',
    pace: '60s turns',
    summary: 'Get your team to shout the secret word without uttering any of the 5 blacked-out forbidden words.',
    slides: [
      {
        title: 'Describe Without Redacted Words',
        body: 'Give fast creative clues for the top word, but never say the word itself, any part of it, or any of the 5 redacted words below.',
        tip: 'No rhyming or spelling out letters!',
        renderVisual: () => <VisTabooCard />,
      },
      {
        title: 'Hit, Buzz, or Skip Fast',
        body: 'In Pass & Play, hand the phone to the clue-giver while an opponent watches for slips. Online rooms check clues automatically!',
        tip: '+1 per Hit · −1 if caught by the Buzzer.',
        renderVisual: () => <VisTabooActions />,
      },
      {
        title: '60-Second Turns & Overtime',
        body: 'Teams trade 60-second rounds until everyone has gone. Deadlocked at the final buzzer? Sudden Death Overtime decides it!',
        tip: 'Use skips wisely on tough cards to keep momentum rolling.',
        renderVisual: () => <VisTabooOvertime />,
      },
    ],
  },
  wavelength: {
    id: 'wavelength',
    title: 'Dial In',
    accent: 'sun',
    players: '2–10 / Pass & Play',
    pace: '4–10 rounds',
    summary: 'Give one clever clue on a 180° spectrum and see how close your table dials the hidden bullseye.',
    slides: [
      {
        title: 'Psychic Peeks the Hidden Wedge',
        body: 'Each round pairs two opposite extremes (like Cold ↔ Hot). Only the Psychic sees where the colored scoring wedge sits.',
        tip: 'In Pass & Play, make sure guessers look away while Psychic peeks!',
        renderVisual: () => <VisWaveTarget />,
      },
      {
        title: 'Drop One Clue & Aim the Dial',
        body: 'The Psychic says one short phrase that lands right on that spot. Guessers drag the red press needle across the 180° dial.',
        tip: 'Don’t use numbers or words from the spectrum labels!',
        renderVisual: () => <VisWaveDial />,
      },
      {
        title: 'Reveal, Score & Steal',
        body: 'Drop the screen to reveal the target! Hit dead center for +4 pts, close for +3, or outer edge for +2.',
        tip: 'In Team mode, the opposing team can call Left or Right for a +1 steal!',
        renderVisual: () => <VisWaveScoring />,
      },
    ],
  },
  spymaster: {
    id: 'spymaster',
    title: 'Press Desk',
    accent: 'kelly',
    players: '2–10 / Pass & Play',
    pace: 'Teams / Co-op',
    summary: 'Link multiple words on a 5×5 grid with one bold clue — clear your desk’s leads and never touch the Retraction.',
    slides: [
      {
        title: 'Desk Chiefs See the Keycard',
        body: 'Two Desk Chiefs secretly see which of the 25 cards belong to Cobalt, Pink, Neutral paper, and the single deadly Retraction.',
        tip: 'Reporters only see plain words until cards are tapped.',
        renderVisual: () => <VisSpyKeycard />,
      },
      {
        title: 'One Word + One Number',
        body: 'Give a single-word clue plus how many cards it links (e.g. OCEAN · 3). Your reporters can tap up to clue + 1 cards!',
        tip: 'Reporters can stop early anytime to stay safe.',
        renderVisual: () => <VisSpyClue />,
      },
      {
        title: 'Avoid the Retraction Card!',
        body: 'Tapping a neutral or rival card immediately ends your turn. Tapping the dark Retraction card loses the game on the spot!',
        tip: 'First desk to clear all of its own colored leads wins.',
        renderVisual: () => <VisSpyDanger />,
      },
    ],
  },
  bomb: {
    id: 'bomb',
    title: 'Hot Type',
    accent: 'tomato',
    players: '1–8 players',
    pace: '8–13s fuse',
    summary: 'Type any valid word containing the sizzling syllable before the fuse snaps — last press standing wins!',
    slides: [
      {
        title: 'Type a Word With the Slug',
        body: 'When the bomb lands on you, type any real English word that contains the glowing syllable anywhere inside it (start, middle, or end).',
        tip: 'Example: STR → STRONG, STREET, or ASTRONAUT.',
        renderVisual: () => <VisBombType />,
      },
      {
        title: 'Faster Fuse, Zero Repeats',
        body: 'Every pass tightens the fuse by 450ms and escalates the syllable heat. Already-used words are rejected — lose a heart if the fuse snaps!',
        tip: 'Keep a few backup endings like -ING, -TION, or -ABLE in mind.',
        renderVisual: () => <VisBombFuse />,
      },
      {
        title: 'Clear the Alphabet Rack for +1 Heart',
        body: 'Every unique letter you type lights up on your 20-letter Alphabet Rack. Clear all 20 to heal +1 Heart and bank +300 bonus points!',
        tip: 'Play Solo Survival or 2–8 player live elimination rooms.',
        renderVisual: () => <VisBombAlphabet />,
      },
    ],
  },
  imposter: {
    id: 'imposter',
    title: 'Imposter',
    accent: 'tomato',
    players: '3–10 players',
    pace: 'Rounds',
    summary: 'Everyone shares a secret word except the Imposter — trade subtle clues, read the room, and vote them out.',
    slides: [
      {
        title: 'Peek Your Secret Dossier',
        body: 'Everyone at the table receives the same secret word — except the hidden Imposter, who must fake knowing it!',
        tip: 'Hold to peek your card privately so nobody sees.',
        renderVisual: () => <VisImposterRoles />,
      },
      {
        title: 'Drop Subtle Clues Around the Table',
        body: 'Take turns giving a short clue. Too vague makes you look guilty; too obvious hands the secret word straight to the Imposter!',
        tip: 'Watch who pauses or echoes someone else’s clue.',
        renderVisual: () => <VisImposterClues />,
      },
      {
        title: 'Vote & Final Word Steal',
        body: 'Debate in chat and cast your ballot to eject the suspect. If caught, the Imposter gets one dramatic final guess at the word to steal the win!',
        tip: 'Survive the vote as Imposter to win outright.',
        renderVisual: () => <VisImposterVote />,
      },
    ],
  },
  'asks-letters': {
    id: 'asks-letters',
    title: 'Twenty-One · Word',
    accent: 'pink',
    players: '1–2 players',
    pace: '21 questions',
    summary: 'Interrogate a hidden 5-letter word using structured letter questions and deduce it within 21 asks.',
    variants: [
      { id: 'asks-letters', label: '5-Letter Word' },
      { id: 'asks-open', label: 'Anything Duel' },
    ],
    slides: [
      {
        title: 'Crack a Hidden 5-Letter Word',
        body: 'A mystery 5-letter word sits locked behind five question marks. Interrogate it smartly to uncover its letters and order.',
        tip: 'Play solo against the press or challenge a friend with your own 5-letter word.',
        renderVisual: () => <VisAsksLettersHidden />,
      },
      {
        title: 'Ask About Letters & Positions',
        body: 'Tap quick question chips to check vowels, specific letters, starting letters, alphabetical order, and more.',
        tip: 'Use binary questions (like “More than 2 vowels?”) to eliminate half the dictionary!',
        renderVisual: () => <VisAsksLettersQA />,
      },
      {
        title: 'Watch Your 21-Ask Budget',
        body: 'Every question AND every direct word guess costs 1 from your 21 budget. Solve it before the counter hits zero!',
        tip: 'Fewer questions used = cleaner victory.',
        renderVisual: () => <VisAsksBudget />,
      },
    ],
  },
  'asks-open': {
    id: 'asks-open',
    title: 'Twenty-One · Anything',
    accent: 'pink',
    players: '2 players',
    pace: '21 questions',
    summary: 'Hide any person, place, or thing, roll 3D dice in the center showdown, and interrogate your friend in live chat.',
    variants: [
      { id: 'asks-open', label: 'Anything Duel' },
      { id: 'asks-letters', label: '5-Letter Word' },
    ],
    slides: [
      {
        title: 'Hide Anything & Roll the Dice',
        body: 'Roll 3D dice in the center showdown to kick off the duel. One player locks in any secret person, place, or thing!',
        tip: 'Dice showdowns highlight the winning face and log every roll in the stream.',
        renderVisual: () => <VisAsksOpenDice />,
      },
      {
        title: 'Free-Form Q&A Chat',
        body: 'Ask anything in plain English! The secret-keeper replies with quick Yes / No / Kind of badges or custom answers.',
        tip: 'Broad categories first: Alive? Real? Bigger than a car?',
        renderVisual: () => <VisAsksOpenChat />,
      },
      {
        title: 'Send an Official Gradient Guess',
        body: 'Think you know it? Toggle Guess mode to send a highlighted gradient guess card. Name it within 21 questions to win!',
        tip: 'Swap roles after each round for a rematch!',
        renderVisual: () => <VisAsksOpenGuess />,
      },
    ],
  },
  quiz: {
    id: 'quiz',
    title: 'Pop Press',
    accent: 'pink',
    players: '1–8 players',
    pace: '12–20s / Q',
    summary: 'Fast modern pop-culture trivia across music, gaming, film & tech — with 50/50 Ink Blots and 2× Final wagers.',
    slides: [
      {
        title: 'Lock Fast for Speed Points',
        body: 'Read the question and tap one of the 4 choices before the timer drains. Faster correct locks bank bigger speed bonuses!',
        tip: 'Filter packs by Music, Gaming, Film, Tech, or All Mixed.',
        renderVisual: () => <VisQuizSpeed />,
      },
      {
        title: 'Use Your 50/50 Ink Blot',
        body: 'You get one 50/50 Ink Blot lifeline per match — tap it on a tough question to black out two wrong options instantly.',
        tip: 'Save your Ink Blot for high-value late questions!',
        renderVisual: () => <VisQuizInkBlot />,
      },
      {
        title: '2× Final Edition Wager',
        body: 'Before the final question, choose whether to Double Down for 2× points — huge comeback potential, but −150 on a miss!',
        tip: 'Play Solo, Vs Bot, 1v1 Duel, or host a live 2–8 player Party Room.',
        renderVisual: () => <VisQuizFinal />,
      },
    ],
  },
  flags: {
    id: 'flags',
    title: 'Flag Dash',
    accent: 'cobalt',
    players: '1–2 players',
    pace: 'Fast',
    summary: 'Identify 120 crisp world flags against the clock in 4 Choices, Type It, Endless 3-Hearts, or 1v1 Duel.',
    slides: [
      {
        title: 'Pick Your Challenge Style',
        body: 'Spot national flags fast in 4 Choices tap mode, or prove true mastery in Type It mode with live country autocomplete.',
        tip: 'Watch out for Tricky Twins like Romania/Chad or Ireland/Côte d’Ivoire!',
        renderVisual: () => <VisFlagChoices />,
      },
      {
        title: 'Build Speed & Streak Multipliers',
        body: 'Answering rapidly without mistakes stacks streak multipliers and hefty speed bonuses on every single flag.',
        tip: 'Filter by World, Europe, Asia, Americas, or Africa.',
        renderVisual: () => <VisFlagStreak />,
      },
      {
        title: 'Sprint, Endless, or 1v1 Duel',
        body: 'Run a 10-flag sprint, survive as far as you can in Endless 3-Hearts, challenge a bot, or duel a friend on identical flags.',
        tip: 'Endless tracks your personal best streak!',
        renderVisual: () => <VisFlagModes />,
      },
    ],
  },
  outline: {
    id: 'outline',
    title: 'Borderline',
    accent: 'kelly',
    players: '1–2 players',
    pace: '6 tries',
    summary: 'Identify real country border silhouettes in six guesses using distance, compass arrows, and proximity heat.',
    slides: [
      {
        title: 'Study Silhouette & Letter Blanks',
        body: 'Free Wordle-style letter-count and space blanks sit below the outline. Unlock Region (−60), Capital (−80), then One Neighbor (−100).',
        tip: 'Stuck? Tap Skip (0 pts) to keep the round moving cleanly.',
        renderVisual: () => <VisOutlineShape />,
      },
      {
        title: 'Follow Distance, Arrow & Heat %',
        body: 'Every miss gives exact kilometers away, a live compass arrow pointing toward the target, and a proximity heat percentage.',
        tip: '90%+ means you’re right next door — check bordering neighbors!',
        renderVisual: () => <VisOutlineCompass />,
      },
      {
        title: 'Iconic, Standard & Full Tiers',
        body: 'Pick Iconic famous shapes, Standard balanced atlas, or Full set (tiny unrecognizable micro-blobs excluded).',
        tip: 'Play Daily, Endless, or 1v1 Duel with matching rounds!',
        renderVisual: () => <VisOutlineModes />,
      },
    ],
  },
  atlas: {
    id: 'atlas',
    title: 'Atlas Spin',
    accent: 'cobalt',
    players: '1–2 players',
    pace: '5–10 rounds',
    summary: 'Spin a blank 2-color cartoony globe with zero country borders — spot countries or name highlighted capitals.',
    slides: [
      {
        title: 'No Borders, Pure Geography',
        body: 'Drag to spin with smooth inertia, pinch or scroll to zoom, and tap to drop your pin on the blank land-and-ocean globe.',
        tip: 'Inside the true country border scores the full 1,000 base points!',
        renderVisual: () => <VisAtlasGlobe />,
      },
      {
        title: '+150 Capital Pin Bonus',
        body: 'In Spot mode, pinning right near the country’s capital triggers a bright ★ Capital bonus (+150). Outside the border decays smoothly by distance.',
        tip: 'Always shown on reveal with a great-circle arc from your pin!',
        renderVisual: () => <VisAtlasCapitalBonus />,
      },
      {
        title: 'Spot or Capitals · Solo & 1v1',
        body: 'Switch to Capitals mode to highlight one country and pick 4 Choices or Type It. 1v1 shows both pins on a shared globe.',
        tip: 'Play Daily Spin, Solo, Vs Bot, or 1v1 Duel!',
        renderVisual: () => <VisAtlasModes />,
      },
    ],
  },
  etymology: {
    id: 'etymology',
    title: 'Rootline',
    accent: 'sun',
    players: '1–2 players',
    pace: '5–10 rounds',
    summary: 'Explore 148 verified word origins — heavy on Ancient Greek roots, surprising semantic shifts, and false-cousin imposters.',
    slides: [
      {
        title: 'Combine Real Root Tiles',
        body: 'In Root Alchemy, stitch morpheme tiles together (like tele- + -scope) to nail the English word — via 4 Choices or Letter Blanks.',
        tip: 'Filter specifically for Greek Roots, Myth & Stories, or Word Cousins!',
        renderVisual: () => <VisEtyAlchemy />,
      },
      {
        title: '3 Crisp Game Formats',
        body: 'Mix Root Alchemy, Original Meaning Shifts (what words used to mean!), and Imposter drills where one word does NOT share the root.',
        tip: 'Unlock a quick origin hint anytime for a small −50 penalty.',
        renderVisual: () => <VisEtyFormats />,
      },
      {
        title: 'Built From Real Lexicons',
        body: 'Every clue shows the verified ancestor chain and fun origin story on reveal — zero vague AI trivia.',
        tip: 'Play Daily Rootline, Solo, Vs Bot, or 1v1 Duel!',
        renderVisual: () => <VisEtyGreek />,
      },
    ],
  },
  language: {
    id: 'language',
    title: 'Foreign Press',
    accent: 'pink',
    players: '1–2 players',
    pace: 'Fast',
    summary: 'Identify 36 real languages from authentic clippings, café slips, rail tickets, postcards, and everyday word trios.',
    slides: [
      {
        title: 'Read Authentic Everyday Print',
        body: 'Each round renders a real phrase or 3-word trio in a Riso found-print style — spot the script, diacritics, and rhythm to name the language.',
        tip: 'Every answer reveals the English translation and the visual tell!',
        renderVisual: () => <VisLangClipping />,
      },
      {
        title: '3 Difficulty Tiers',
        body: 'Warm up with 12 distinct Scripts, move to 14 Global everyday languages, or brave 10 tricky Latin/Slavic Cousin pairs.',
        tip: 'Switch between Sentences and compact Word Trios anytime.',
        renderVisual: () => <VisLangTiers />,
      },
      {
        title: '2-Step Hints & Endless 3-Hearts',
        body: 'Tap Hint 1 to pull a fresh second snippet (−40 pts), or Hint 2 for the language family and region (−60 pts).',
        tip: 'Play Daily, Endless 3-Hearts, Solo, Vs Bot, or 1v1 Duel!',
        renderVisual: () => <VisLangHints />,
      },
    ],
  },
  greek: {
    id: 'greek',
    title: 'Greek',
    accent: 'cobalt',
    players: '1–2 players',
    pace: '6–10 drills',
    summary: '75 curated Modern Greek exercises across Fill-in, Word Meaning, Sentence Building, Synonym Pairs, and Greek/Greeklish Typing.',
    slides: [
      {
        title: '5 Tactile Ways to Learn Greek',
        body: 'Snap Greek tiles into blanks, translate sentences word-by-word, match 4×2 synonym boards, and type in Greek script or Greeklish.',
        tip: 'Native Greek neural audio + 0.8× slow playback on every card!',
        renderVisual: () => (
          <div className="flex flex-col items-center gap-2">
            <PillTag className="bg-[#0D5EAF] text-white">Ελληνικά · 75 Drills</PillTag>
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-ink bg-[#F3F8FE] px-3 py-2 font-display text-sm font-black text-[#1B1A1F] shadow-print-sm">
              <span>Μου</span>
              <span className="rounded-lg border-2 border-ink bg-[#0D5EAF] px-2 py-0.5 text-white">λείπεις</span>
              <span>πολύ</span>
            </div>
          </div>
        ),
      },
      {
        title: '3 Difficulty Crests (A1 → C1)',
        body: 'Climb from First Steps (A1 ★☆☆) to Everyday (A2–B1 ★★☆) and Wordsmith (B2–C1 ★★★) with phonetic sound guides and cultural notes.',
        tip: 'Missed cards can be replayed in one tap right after any lesson.',
        renderVisual: () => (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <PillTag className="bg-[#FAF8F2] text-[#0D5EAF]">★ A1</PillTag>
            <PillTag className="bg-[#0D5EAF] text-white">★★ A2–B1</PillTag>
            <PillTag className="bg-[#093E78] text-[#FAF8F2]">★★★ B2–C1</PillTag>
          </div>
        ),
      },
      {
        title: 'Your Greek Wordbook',
        body: 'Every Daily 6 and Practice lesson stamps words like μεράκι and φιλότιμο into your Wordbook with 3-star mastery tracking.',
        tip: 'Play Daily, Practice, Solo, Vs Bot, or 1v1 Friend Duel!',
        renderVisual: () => (
          <div className="flex items-center gap-2 rounded-xl border-2 border-ink bg-[#F3F8FE] px-3 py-2 text-[#1B1A1F] shadow-print-sm">
            <span className="font-display text-sm font-black">μεράκι</span>
            <span className="text-xs font-bold opacity-75">soul &amp; passion</span>
          </div>
        ),
      },
    ],
  },
  spanish: {
    id: 'spanish',
    title: 'Spanish',
    accent: 'tomato',
    players: '1–2 players',
    pace: '6–10 drills',
    summary: '75 curated Spanish exercises across Fill-in, False Friends, Sentence Building, Synonym Pairs, and forgiving Typing.',
    slides: [
      {
        title: '5 Tactile Ways to Learn Spanish',
        body: 'Snap tiles into blanks, spot false friends like éxito vs. exit, build sentences, match 4×2 synonyms, and type with quick-accent chips.',
        tip: 'Native Spanish neural audio + 0.8× slow playback on every card!',
        renderVisual: () => (
          <div className="flex flex-col items-center gap-2">
            <PillTag className="bg-[#C60B1E] text-white">Español · 75 Drills</PillTag>
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-ink bg-[#FFF9EB] px-3 py-2 font-display text-sm font-black text-[#1B130C] shadow-print-sm">
              <span>¡Qué</span>
              <span className="rounded-lg border-2 border-ink bg-[#F5C000] px-2 py-0.5 text-[#1B130C]">alegría</span>
              <span>verte!</span>
            </div>
          </div>
        ),
      },
      {
        title: '3 Difficulty Crests (A1 → C1)',
        body: 'Climb from First Steps (A1 ★☆☆) to Everyday (A2–B1 ★★☆) and Wordsmith (B2–C1 ★★★) with forgiving accent coaching.',
        tip: 'Missing an accent or tiny typo still counts — with a gentle tip.',
        renderVisual: () => (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <PillTag className="bg-[#F5C000] text-[#1B130C]">★ A1</PillTag>
            <PillTag className="bg-[#C60B1E] text-white">★★ A2–B1</PillTag>
            <PillTag className="bg-[#8F0816] text-[#F5C000]">★★★ B2–C1</PillTag>
          </div>
        ),
      },
      {
        title: 'Your Spanish Wordbook',
        body: 'Every Daily 6 and Practice lesson stamps gems like sobremesa and madrugar into your Wordbook with 3-star mastery tracking.',
        tip: 'Play Daily, Practice, Solo, Vs Bot, or 1v1 Friend Duel!',
        renderVisual: () => (
          <div className="flex items-center gap-2 rounded-xl border-2 border-ink bg-[#FFF9EB] px-3 py-2 text-[#1B130C] shadow-print-sm">
            <span className="font-display text-sm font-black">sobremesa</span>
            <span className="text-xs font-bold opacity-75">post-meal chat</span>
          </div>
        ),
      },
    ],
  },
  phrasebook: {
    id: 'phrasebook',
    title: 'Phrasebook',
    accent: 'kelly',
    players: '1–2 players',
    pace: '6–10 drills',
    summary: '150 curated Greek & Spanish exercises across Fill-in, Word Meaning, Sentence Building, Synonym Pairs, and Typing.',
    slides: [
      {
        title: '5 Tactile Ways to Learn',
        body: 'Snap tiles into sentence blanks, build translations word-by-word, match 4×2 synonym boards, decode idioms, and type with forgiving accent & Greeklish grading.',
        tip: 'Every card includes native neural audio + 0.8× slow playback!',
        renderVisual: () => (
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-1.5">
              <PillTag className="bg-cobalt text-on-cobalt">Ελληνικά</PillTag>
              <PillTag className="bg-sun text-on-sun">Español</PillTag>
              <PillTag className="bg-kelly text-on-kelly">150 Drills</PillTag>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-ink bg-card px-3 py-2 font-display text-sm font-black shadow-print-sm">
              <span>Μου</span>
              <span className="rounded-lg border-2 border-ink bg-kelly px-2 py-0.5 text-on-kelly">λείπεις</span>
              <span>πολύ</span>
            </div>
          </div>
        ),
      },
      {
        title: '3 Clear Difficulty Crests',
        body: 'Climb from First Steps (A1 ★☆☆) to Everyday (A2–B1 ★★☆) and Wordsmith (B2–C1 ★★★) with curated linguistic micro-notes on every answer.',
        tip: 'Missed cards can be replayed in one tap right after any lesson.',
        renderVisual: () => (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <PillTag className="bg-kelly text-on-kelly">★ A1 First Steps</PillTag>
            <PillTag className="bg-cobalt text-on-cobalt">★★ A2–B1 Everyday</PillTag>
            <PillTag className="bg-pink text-on-pink">★★★ B2–C1 Wordsmith</PillTag>
          </div>
        ),
      },
      {
        title: 'Build Your Personal Wordbook',
        body: 'Every Daily 6 and Practice lesson automatically stamps new vocabulary into your Wordbook with 3-star mastery tracking and instant audio replay.',
        tip: 'Play Daily, Practice, Solo, Vs Bot, or 1v1 Friend Duel!',
        renderVisual: () => (
          <div className="flex items-center gap-2 rounded-xl border-2 border-ink bg-card px-3 py-2 shadow-print-sm">
            <span className="font-display text-sm font-black text-ink">μεράκι</span>
            <span className="text-xs font-bold text-ink-soft">soul &amp; passion</span>
            <span className="flex gap-0.5 text-sun">
              <Star className="h-3.5 w-3.5 fill-current stroke-ink" />
              <Star className="h-3.5 w-3.5 fill-current stroke-ink" />
              <Star className="h-3.5 w-3.5 fill-current stroke-ink" />
            </span>
          </div>
        ),
      },
    ],
  },
  wordsearch: {
    id: 'wordsearch',
    title: 'Word Search',
    accent: 'pink',
    players: '1–2 players',
    pace: 'Chill / Race',
    summary: 'The beloved newsstand Sopa de Letras — hunt crossing words across 40 themed magazine grids.',
    slides: [
      {
        title: 'Drag or Tap First → Last',
        body: 'Swipe straight across horizontal, vertical, or diagonal words — or tap the first and last letter to lock a match.',
        tip: 'Words cross naturally just like classic printed puzzle books!',
        renderVisual: () => (
          <div className="flex flex-col items-center gap-2">
            <div className="grid grid-cols-5 gap-1 rounded-xl border-2 border-ink bg-paper p-2 shadow-print-sm">
              {'C,A,F,E,Z,M,L,O,V,E,T,R,A,C,E'.split(',').map((ch, i) => (
                <span
                  key={i}
                  className={cn(
                    'grid h-7 w-7 place-items-center rounded-full font-display text-xs font-black',
                    i <= 3 ? 'bg-pink/55 text-ink' : i >= 6 && i <= 9 ? 'bg-sun/65 text-ink' : 'text-ink-soft'
                  )}
                >
                  {ch}
                </span>
              ))}
            </div>
            <PillTag className="bg-pink text-on-pink">40 magazine themes</PillTag>
          </div>
        ),
      },
      {
        title: 'Daily, Endless, 1v1 & Co-op',
        body: 'Play Quick 8×8, Classic 10×10, or Mega 12×12 solo, race a friend 1v1, or highlight the same grid together in Co-op.',
        tip: 'Stuck? Tap Hint (−40) to ping the start of a hidden word.',
        renderVisual: () => (
          <div className="flex items-center gap-2">
            <PillTag className="bg-card text-ink">8×8</PillTag>
            <PillTag className="bg-pink text-on-pink">10×10</PillTag>
            <PillTag className="bg-sun text-on-sun">12×12</PillTag>
          </div>
        ),
      },
    ],
  },
};

/** Maps a catalog game ID to its default interactive tutorial guide ID. */
export function catalogIdToHelpId(id: string): HowToId {
  switch (id) {
    case 'crossword':
      return 'crossword-clues';
    case 'asks':
      return 'asks-open';
    default:
      return (id in HELP_GUIDES ? id : 'solo') as HowToId;
  }
}

/** Infers a HelpGuide ID from a ModeInfoPanel title if `helpId` was not explicitly passed. */
export function inferHelpIdFromTitle(title: string): HowToId | null {
  const t = title.trim().toLowerCase();
  if (t.includes('solo') || t.includes('daily')) return 'solo';
  if (t.includes('multiplayer')) return 'multiplayer';
  if (t.includes('speed')) return 'speed';
  if (t.includes('codeword') || t.includes('cipher')) return 'crossword-cipher';
  if (t.includes('crossword')) return 'crossword-clues';
  if (t.includes('rack')) return 'rack';
  if (t.includes('trail')) return 'trail';
  if (t.includes('splice')) return 'splice';
  if (t.includes('anything')) return 'asks-open';
  if (t.includes('twenty-one') || t.includes('21')) return 'asks-letters';
  if (t.includes('imposter')) return 'imposter';
  if (t.includes('redacted') || t.includes('taboo')) return 'taboo';
  if (t.includes('flag')) return 'flags';
  if (t.includes('borderline') || t.includes('outline')) return 'outline';
  if (t.includes('atlas')) return 'atlas';
  if (t.includes('rootline') || t.includes('etymology')) return 'etymology';
  if (t.includes('foreign') || t.includes('language')) return 'language';
  if (t === 'greek') return 'greek';
  if (t === 'spanish') return 'spanish';
  if (t.includes('phrasebook')) return 'phrasebook';
  if (t.includes('word search') || t.includes('sopa')) return 'wordsearch';
  if (t.includes('pop press') || t.includes('quiz')) return 'quiz';
  if (t.includes('hot type') || t.includes('bomb')) return 'bomb';
  if (t.includes('headlines') || t.includes('connections')) return 'connections';
  if (t.includes('dial in') || t.includes('wavelength')) return 'wavelength';
  if (t.includes('press desk') || t.includes('spymaster')) return 'spymaster';
  return null;
}
