'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Flame, Scissors, Sparkles, X, Zap } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import type { QuizContentCategory, QuizDifficulty } from '@/lib/play/quiz';
import { cn } from '@/lib/utils';

export interface QuizArenaQuestion {
  id: string;
  category: QuizContentCategory;
  prompt: string;
  options: [string, string, string, string];
  difficulty: QuizDifficulty;
  answerIndex?: 0 | 1 | 2 | 3;
  quip?: string;
}

export interface QuizRevealInfo {
  correctIndex: 0 | 1 | 2 | 3;
  quip: string;
  points?: number;
  correct?: boolean;
  optionCounts?: [number, number, number, number] | null;
}

const DIFF_CLS: Record<QuizDifficulty, string> = {
  easy: 'bg-kelly/15 text-kelly border-kelly/40',
  medium: 'bg-sun/25 text-[hsl(var(--sun-text))] border-sun/60',
  spicy: 'bg-tomato/15 text-tomato border-tomato/45',
};

const DIFF_LABEL: Record<QuizDifficulty, string> = {
  easy: 'Warm-up',
  medium: 'Press',
  spicy: 'Spicy',
};

/**
 * Shared Pop Press trivia arena supporting Solo/Bot/1v1 and synchronized Party Rooms.
 * Hotkeys: 1–4 pick option, H triggers 50/50 Ink Blot, D toggles 2× Double Down on Final Edition.
 */
export function QuizArena({
  question,
  index,
  total,
  secondsPerQ,
  endsAt,
  paused = false,
  streak,
  score,
  isFinal,
  doubled,
  onToggleDouble,
  fiftyAvailable,
  redactedIndices,
  onUseFifty,
  pickedIndex,
  locked = false,
  reveal,
  onPick,
  onTimeout,
  onNext,
  nextLabel = 'Next',
  topSlot,
  bottomSlot,
  fit = false,
}: {
  question: QuizArenaQuestion;
  index: number;
  total: number;
  secondsPerQ: number;
  /** Optional server-anchored deadline (ms). When omitted, a local timer starts on question change. */
  endsAt?: number | null;
  paused?: boolean;
  streak: number;
  score: number;
  isFinal: boolean;
  doubled: boolean;
  onToggleDouble?: () => void;
  fiftyAvailable: boolean;
  redactedIndices: number[];
  onUseFifty?: () => void;
  pickedIndex: number | null;
  locked?: boolean;
  reveal: QuizRevealInfo | null;
  onPick: (choiceIndex: number, elapsedMs: number) => void;
  onTimeout?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  topSlot?: React.ReactNode;
  bottomSlot?: React.ReactNode;
  /** Tighten vertical spacing so the full question + 4 choices fit in one phone viewport without scrolling. */
  fit?: boolean;
}) {
  const { playSound, triggerHaptic } = useSound();
  const shownAtRef = useRef<number>(Date.now());
  const timedOutRef = useRef(false);
  const [remainingMs, setRemainingMs] = useState(secondsPerQ * 1000);

  // Reset clock and timeout guard on every new question.
  useEffect(() => {
    shownAtRef.current = Date.now();
    timedOutRef.current = false;
    const initMs = endsAt ? Math.max(0, endsAt - Date.now()) : secondsPerQ * 1000;
    setRemainingMs(initMs);
  }, [question.id, index, endsAt, secondsPerQ]);

  useEffect(() => {
    if (paused || reveal) return;
    const budgetMs = secondsPerQ * 1000;
    const tick = () => {
      const targetEnd = endsAt ?? shownAtRef.current + budgetMs;
      const left = Math.max(0, targetEnd - Date.now());
      setRemainingMs(left);
      if (left <= 0 && !timedOutRef.current) {
        timedOutRef.current = true;
        onTimeout?.();
      }
    };
    tick();
    const t = window.setInterval(tick, 100);
    return () => window.clearInterval(t);
  }, [paused, reveal, endsAt, secondsPerQ, onTimeout]);

  const pickOption = useCallback(
    (idx: number) => {
      if (paused || locked || Boolean(reveal) || redactedIndices.includes(idx)) return;
      const budgetMs = secondsPerQ * 1000;
      const targetEnd = endsAt ?? shownAtRef.current + budgetMs;
      const elapsedMs = Math.max(
        0,
        Math.min(budgetMs, endsAt ? budgetMs - Math.max(0, targetEnd - Date.now()) : Date.now() - shownAtRef.current),
      );
      playSound('click_pallo');
      triggerHaptic('light');
      onPick(idx, elapsedMs);
    },
    [paused, locked, reveal, redactedIndices, secondsPerQ, endsAt, onPick, playSound, triggerHaptic],
  );

  // Keyboard shortcuts: 1-4 pick, H = 50/50 Ink Blot, D = Double Down, Enter/Space = Next on reveal.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (reveal) {
        if ((e.key === 'Enter' || e.key === ' ') && onNext) {
          e.preventDefault();
          onNext();
        }
        return;
      }
      if (locked) return;
      const digit = Number(e.key);
      if (digit >= 1 && digit <= 4) {
        e.preventDefault();
        pickOption(digit - 1);
      } else if ((e.key === 'h' || e.key === 'H') && fiftyAvailable && onUseFifty && redactedIndices.length === 0) {
        e.preventDefault();
        playSound('pop_tap');
        onUseFifty();
      } else if ((e.key === 'd' || e.key === 'D') && isFinal && onToggleDouble) {
        e.preventDefault();
        playSound('pop_tap');
        onToggleDouble();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, reveal, onNext, locked, pickOption, fiftyAvailable, onUseFifty, redactedIndices.length, isFinal, onToggleDouble, playSound]);

  const budgetMs = secondsPerQ * 1000;
  const pct = Math.max(0, Math.min(100, (remainingMs / budgetMs) * 100));
  const secsLeft = Math.ceil(remainingMs / 1000);
  const totalVotes = reveal?.optionCounts
    ? reveal.optionCounts.reduce((s, n) => s + n, 0)
    : 0;

  return (
    <div className={cn('mx-auto flex w-full max-w-lg flex-col', fit ? 'min-h-0 flex-1 gap-2 pb-2' : 'gap-3.5 pb-6')}>
      {topSlot && <div className="shrink-0">{topSlot}</div>}

      {/* Header Telemetry Strip */}
      <div className="flex shrink-0 items-center justify-between gap-2 text-xs font-extrabold">
        <div className="flex items-center gap-1.5">
          <span className="numeral inline-flex items-center rounded-full border-[1.5px] border-ink bg-card px-2.5 py-0.5 font-black">
            {index + 1}/{total}
          </span>
          {isFinal && (
            <span className="inline-flex animate-stamp-in items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun px-2 py-0.5 text-[0.68rem] font-black uppercase text-on-sun">
              <Sparkles className="h-3 w-3" /> Final Edition
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {streak >= 2 && (
            <span className="inline-flex animate-stamp-in items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun px-2 py-0.5 text-on-sun">
              <Flame className="h-3.5 w-3.5" /> {streak}×
            </span>
          )}
          <span className="numeral rounded-full border-[1.5px] border-ink bg-ink px-2.5 py-0.5 text-paper">
            {score.toLocaleString()} pts
          </span>
        </div>
      </div>

      {/* Press Clock Bar */}
      <div className="flex shrink-0 items-center gap-2.5">
        <div className={cn('relative flex-1 overflow-hidden rounded-full border-2 border-ink bg-paper-sunk', fit ? 'h-2.5' : 'h-3')}>
          <div
            className={cn(
              'h-full transition-[width,background-color] duration-100 ease-linear',
              reveal ? 'bg-ink/25' : pct < 30 ? 'bg-tomato' : pct < 55 ? 'bg-sun' : 'bg-pink',
            )}
            style={{ width: `${reveal ? 0 : pct}%` }}
          />
        </div>
        <span
          className={cn(
            'numeral w-9 text-right font-display text-sm font-black',
            !reveal && pct < 30 ? 'animate-pulse text-tomato' : 'text-ink',
          )}
        >
          {reveal ? '—' : `${secsLeft}s`}
        </span>
      </div>

      {/* Question Card */}
      <div
        key={`${question.id}-${index}`}
        className={cn(
          'sheet board-paper game-stage animate-press-in relative shrink-0 overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print',
          fit ? 'p-3 sm:p-4' : 'p-4 sm:p-5'
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full border-[1.5px] border-ink/30 bg-paper px-2.5 py-0.5 text-[0.7rem] font-extrabold text-ink">
            {question.category}
          </span>
          <span className={cn('rounded-full border px-2 py-0.5 text-[0.65rem] font-black uppercase', DIFF_CLS[question.difficulty])}>
            {DIFF_LABEL[question.difficulty]}
          </span>
        </div>

        <h2
          className={cn(
            'font-display font-extrabold leading-snug tracking-[-0.01em] text-ink',
            fit ? 'mt-2 text-[1.12rem] sm:text-[1.35rem]' : 'mt-3 text-xl sm:text-[1.45rem]'
          )}
        >
          {question.prompt}
        </h2>

        {/* Power-ups row: 50/50 Ink Blot & Final Edition 2× Double Down */}
        {!reveal && (
          <div className={cn('flex flex-wrap items-center gap-2 border-t border-dashed border-ink/20', fit ? 'mt-2.5 pt-2' : 'mt-3.5 pt-3')}>
            <button
              type="button"
              disabled={!fiftyAvailable || locked || redactedIndices.length > 0}
              onClick={() => {
                playSound('pop_tap');
                triggerHaptic('light');
                onUseFifty?.();
              }}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] px-3 text-xs font-extrabold transition-colors',
                fiftyAvailable && !locked && redactedIndices.length === 0
                  ? 'border-ink bg-paper text-ink shadow-print-sm hover:bg-ink hover:text-paper'
                  : 'border-ink/20 bg-paper-sunk text-ink-soft opacity-60',
              )}
            >
              <Scissors className="h-3.5 w-3.5" />
              {redactedIndices.length > 0
                ? '2 ink-blotted!'
                : fiftyAvailable
                  ? '50/50 Ink Blot'
                  : '50/50 spent'}
              {fiftyAvailable && redactedIndices.length === 0 && (
                <span className="hidden rounded border border-current/30 px-1 text-[0.58rem] opacity-70 sm:inline">H</span>
              )}
            </button>

            {isFinal && onToggleDouble && (
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  playSound('pop_tap');
                  triggerHaptic('light');
                  onToggleDouble();
                }}
                aria-pressed={doubled}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] border-ink px-3 text-xs font-black transition-all',
                  doubled
                    ? 'bg-sun text-on-sun shadow-print-sm -translate-y-px'
                    : 'bg-paper text-ink hover:bg-sun/25',
                )}
              >
                <Zap className="h-3.5 w-3.5" />
                {doubled ? '2× Double Down ON (−150 miss)' : '2× Double Down?'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4 Answer Choices */}
      <div className={cn('grid shrink-0 grid-cols-1 sm:grid-cols-2', fit ? 'gap-2' : 'gap-2.5')}>
        {question.options.map((opt, idx) => {
          const isRedacted = redactedIndices.includes(idx);
          const isPicked = pickedIndex === idx;
          const isCorrect = reveal && idx === reveal.correctIndex;
          const isWrongPick = reveal && isPicked && idx !== reveal.correctIndex;
          const voteCount = reveal?.optionCounts ? reveal.optionCounts[idx] : 0;
          const votePct = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;

          return (
            <button
              key={idx}
              type="button"
              disabled={paused || locked || Boolean(reveal) || isRedacted}
              onClick={() => pickOption(idx)}
              className={cn(
                'btn-press relative flex w-full items-center justify-between gap-2.5 overflow-hidden text-left transition-colors [--press:3px]',
                fit ? 'min-h-[2.95rem] px-3 py-2' : 'min-h-[3.5rem] px-4 py-3',
                !reveal && !isPicked && !isRedacted && 'bg-card text-ink hover:bg-pink/15',
                !reveal && isPicked && 'bg-ink text-paper',
                isRedacted && !reveal && 'border-ink bg-paper-sunk text-ink-soft/40 opacity-80',
                isCorrect && 'bg-kelly text-on-kelly',
                isWrongPick && 'bg-tomato text-on-tomato',
                reveal && !isCorrect && !isWrongPick && 'bg-card/70 text-ink-soft opacity-75',
              )}
            >
              {/* Party vote distribution bar during reveal */}
              {reveal?.optionCounts && (
                <span
                  aria-hidden
                  className={cn(
                    'pointer-events-none absolute inset-y-0 left-0 transition-[width] duration-500 ease-out',
                    isCorrect ? 'bg-paper/20' : isWrongPick ? 'bg-ink/15' : 'bg-ink/10',
                  )}
                  style={{ width: `${votePct}%` }}
                />
              )}

              {/* Riso black ink redaction bars for 50/50 Ink Blot */}
              {isRedacted && !reveal && (
                <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center px-3">
                  <span className="h-3.5 w-full -rotate-2 rounded-[2px] bg-ink shadow-[0_1px_0_hsl(var(--paper))]" />
                </span>
              )}

              <span className="relative z-10 flex min-w-0 flex-1 items-center gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded border-[1.5px] border-current/35 text-[0.7rem] font-black">
                  {isCorrect ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  ) : isWrongPick ? (
                    <X className="h-3.5 w-3.5" strokeWidth={3} />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span className="font-display text-[0.98rem] font-bold leading-snug">{opt}</span>
              </span>

              {reveal?.optionCounts && (
                <span className="numeral relative z-10 shrink-0 rounded-full border border-current/30 bg-paper/20 px-2 py-0.5 text-[0.68rem] font-black">
                  {voteCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Reveal Stamp & Quip Card */}
      {reveal && (
        <div
          className={cn(
            'sheet-flat animate-press-in flex flex-col gap-2.5 rounded-xl border-2 border-ink p-3.5 shadow-print-sm sm:flex-row sm:items-center sm:justify-between',
            reveal.correct === true ? 'bg-kelly/15' : reveal.correct === false ? 'bg-tomato/10' : 'bg-card',
          )}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {typeof reveal.points === 'number' && (
                <span
                  className={cn(
                    'numeral rounded-md border-[1.5px] border-ink px-2 py-0.5 font-display text-sm font-black',
                    reveal.points > 0
                      ? 'bg-kelly text-on-kelly'
                      : reveal.points < 0
                        ? 'bg-tomato text-on-tomato'
                        : 'bg-paper text-ink',
                  )}
                >
                  {reveal.points > 0 ? `+${reveal.points}` : reveal.points}
                </span>
              )}
              <span className="text-xs font-black uppercase text-ink">
                {reveal.correct === true
                  ? 'Nailed it!'
                  : pickedIndex === -1
                    ? 'Time’s up!'
                    : 'Missed!'}
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold leading-snug text-ink-soft">{reveal.quip}</p>
          </div>
          {onNext && (
            <button
              type="button"
              onClick={onNext}
              className="btn-press h-9 shrink-0 bg-ink px-3.5 text-xs text-paper [--press:2px]"
            >
              {nextLabel} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {bottomSlot}
    </div>
  );
}
