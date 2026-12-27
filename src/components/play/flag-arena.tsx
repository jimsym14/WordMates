'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Flame, Lightbulb, Search, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import {
  searchCountries,
  type CountryEntry,
  type FlagInputMode,
} from '@/lib/play/geo';
import { cn } from '@/lib/utils';

export interface FlagFeedback {
  correct: boolean;
  correctCode: string;
  correctName: string;
  fact: string;
  points: number;
  pickedCode?: string | null;
}

/**
 * Shared Flag Dash card arena supporting both 4 Choices (hotkeys 1–4)
 * and Type It (fuzzy autocomplete + arrow/Enter selection).
 */
export function FlagArena({
  country,
  choices,
  inputMode,
  index,
  total,
  streak,
  score,
  disabled = false,
  paused = false,
  feedback,
  onGuess,
  onNext,
  topSlot,
}: {
  country: CountryEntry;
  choices: CountryEntry[];
  inputMode: FlagInputMode;
  index: number;
  total: number | null;
  streak: number;
  score: number;
  disabled?: boolean;
  paused?: boolean;
  feedback: FlagFeedback | null;
  onGuess: (guess: string, elapsedMs: number, hintUsed: boolean) => void;
  onNext: () => void;
  topSlot?: React.ReactNode;
}) {
  const { playSound, triggerHaptic } = useSound();
  const [hintUsed, setHintUsed] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const shownAtRef = useRef<number>(Date.now());
  const nextTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setHintUsed(false);
    setQuery('');
    setHighlightIdx(0);
    shownAtRef.current = Date.now();
    if (inputMode === 'type' && !paused) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [country.code, index, inputMode, paused]);

  // Auto-advance after brief reveal beat unless user taps Next first.
  useEffect(() => {
    if (!feedback || paused) return;
    const delay = feedback.correct ? 1050 : 1850;
    nextTimerRef.current = window.setTimeout(onNext, delay);
    return () => {
      if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    };
  }, [feedback, paused, onNext]);

  const submit = useCallback(
    (guess: string) => {
      if (disabled || paused || feedback) return;
      const elapsedMs = Math.max(0, Date.now() - shownAtRef.current);
      playSound('click_pallo');
      onGuess(guess, elapsedMs, hintUsed);
    },
    [disabled, paused, feedback, hintUsed, onGuess, playSound]
  );

  const suggestions = useMemo(() => (inputMode === 'type' ? searchCountries(query, 6) : []), [inputMode, query]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [suggestions.length]);

  // Keyboard hotkeys 1-4 for Choices mode (and Enter/Space for Next during feedback).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || e.metaKey || e.ctrlKey || e.altKey) return;
      if (feedback) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
          onNext();
        }
        return;
      }
      if (inputMode === 'choices') {
        const digit = Number(e.key);
        if (digit >= 1 && digit <= 4 && choices[digit - 1]) {
          e.preventDefault();
          submit(choices[digit - 1].code);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, feedback, inputMode, choices, submit, onNext]);

  const handleTypeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(suggestions.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const pick = suggestions[highlightIdx];
      if (pick) submit(pick.name);
      else if (query.trim()) submit(query.trim());
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3.5 pb-6">
      {topSlot}

      {/* Progress & Streak Strip */}
      <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-0.5">
          <span className="numeral text-sm font-black">
            {total ? `${index + 1}/${total}` : `#${index + 1}`}
          </span>
        </span>

        <div className="flex items-center gap-2">
          {streak >= 2 && (
            <span className="inline-flex animate-stamp-in items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun px-2 py-0.5 text-on-sun">
              <Flame className="h-3.5 w-3.5" /> {streak}x
            </span>
          )}
          <span className="numeral rounded-full border-[1.5px] border-ink bg-ink px-2.5 py-0.5 text-paper">
            {score.toLocaleString()} pts
          </span>
        </div>
      </div>

      {/* Crisp Local SVG Flag Card */}
      <div className="sheet board-paper game-stage relative overflow-hidden rounded-2xl border-2 border-ink bg-card p-3 shadow-print sm:p-4">
        <div
          key={`${country.code}-${index}`}
          className="animate-press-in relative aspect-[3/2] w-full overflow-hidden rounded-xl border-2 border-ink bg-paper-sunk shadow-print-sm"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/flags/${country.code.toLowerCase()}.svg`}
            alt={feedback ? `${feedback.correctName} flag` : 'Mystery country flag'}
            className="h-full w-full object-cover"
            draggable={false}
          />
          {feedback && (
            <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center px-2">
              <span
                className={cn(
                  'animate-stamp-in inline-flex items-center gap-1.5 rounded-lg border-2 border-ink px-3 py-1 font-display text-sm font-black shadow-print-sm sm:text-base',
                  feedback.correct ? 'bg-kelly text-on-kelly' : 'bg-tomato text-on-tomato'
                )}
              >
                {feedback.correct ? (
                  <>
                    <Check className="h-4 w-4" strokeWidth={3} /> +{feedback.points}
                  </>
                ) : (
                  <>
                    <X className="h-4 w-4" strokeWidth={3} /> {feedback.correctName}
                  </>
                )}
              </span>
            </div>
          )}
        </div>

        {/* Hint or Fact Strip */}
        <div className="mt-3 flex min-h-[2.25rem] items-center justify-between gap-2">
          {feedback ? (
            <div className="flex w-full items-center justify-between gap-2">
              <p className="min-w-0 flex-1 text-xs font-semibold leading-snug text-ink-soft">
                {feedback.fact}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
                  onNext();
                }}
                className="btn-press h-8 shrink-0 bg-ink px-3 text-xs text-paper [--press:2px]"
              >
                Next <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : hintUsed ? (
            <p className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-ink/25 bg-sun/20 px-3 py-1.5 text-center text-xs font-bold text-ink">
              <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[hsl(var(--sun-text))]" />
              {country.region} · Capital: {country.capital}
            </p>
          ) : (
            <button
              type="button"
              disabled={disabled || paused}
              onClick={() => {
                playSound('pop_tap');
                triggerHaptic('light');
                setHintUsed(true);
              }}
              className="mx-auto inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] border-ink/35 bg-paper px-3 text-xs font-bold text-ink-soft transition-colors hover:border-ink hover:bg-sun/25 hover:text-ink"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              Show hint (−40 pts)
            </button>
          )}
        </div>
      </div>

      {/* Input Area: 4 Choices OR Type It */}
      {inputMode === 'choices' ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {choices.map((opt, idx) => {
            const isCorrect = feedback && opt.code === feedback.correctCode;
            const isWrongPick = feedback && !feedback.correct && feedback.pickedCode === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                disabled={disabled || paused || Boolean(feedback)}
                onClick={() => submit(opt.code)}
                className={cn(
                  'btn-press relative flex h-13 w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-black transition-colors [--press:3px]',
                  !feedback && 'bg-card text-ink hover:bg-sun/25',
                  isCorrect && 'bg-kelly text-on-kelly',
                  isWrongPick && 'bg-tomato text-on-tomato',
                  feedback && !isCorrect && !isWrongPick && 'bg-card/60 text-ink-soft opacity-60'
                )}
              >
                <span className="truncate font-display text-base">{opt.name}</span>
                <span className="hidden h-5 w-5 shrink-0 place-items-center rounded border border-current/30 text-[0.65rem] font-black opacity-65 sm:grid">
                  {idx + 1}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="relative space-y-2">
          <div className="relative flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              <input
                ref={inputRef}
                value={query}
                disabled={disabled || paused || Boolean(feedback)}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleTypeKeyDown}
                placeholder="Type the country name…"
                className="h-12 w-full rounded-xl border-2 border-ink bg-card pl-9 pr-3 text-base font-bold outline-none placeholder:font-normal placeholder:text-ink-soft focus-visible:border-cobalt disabled:opacity-60"
                autoComplete="off"
                aria-label="Guess country name"
              />
            </div>
            <button
              type="button"
              disabled={disabled || paused || Boolean(feedback) || !query.trim()}
              onClick={() => submit(suggestions[highlightIdx]?.name ?? query.trim())}
              className="btn-press h-12 shrink-0 bg-cobalt px-4 text-sm text-on-cobalt [--press:3px]"
            >
              Lock in
            </button>
          </div>

          {!feedback && suggestions.length > 0 && (
            <ul className="sheet-flat overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print-sm">
              {suggestions.map((c, idx) => (
                <li key={c.code}>
                  <button
                    type="button"
                    onClick={() => submit(c.name)}
                    className={cn(
                      'flex w-full items-center justify-between px-3.5 py-2 text-left text-sm font-bold transition-colors',
                      idx === highlightIdx ? 'bg-cobalt text-on-cobalt' : 'text-ink hover:bg-ink/[0.06]'
                    )}
                  >
                    <span>{c.name}</span>
                    <span className="text-[0.68rem] opacity-75">{c.region}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
