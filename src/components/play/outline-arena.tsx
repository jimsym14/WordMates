'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, FastForward, Globe2, Lightbulb, MapPin, Search, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { searchCountries, type CountryEntry } from '@/lib/play/geo';
import {
  COUNTRY_OUTLINES,
  OUTLINE_MAX_TRIES,
  outlineDisplayCapital,
  outlineLetterPattern,
  outlineNeighborHint,
  type OutlineGuess,
} from '@/lib/play/outline';
import { cn } from '@/lib/utils';

/**
 * Reusable Borderline cartographic arena:
 * - Natural Earth 10m SVG silhouette inside a Riso atlas plate
 * - Default free Wordle-style letter-count & space blanks underneath the silhouette
 * - Exact 3-step hint ladder: Region (−60), Capital (−80), One Neighbor (−100)
 * - Clean inline-confirmed Skip button (0 pts, reveals country + flag + fact)
 * - Autocomplete country search filtering out already-guessed countries
 * - 6-slot radar history table with distance (km), compass arrow, and proximity bar
 */
export function OutlineArena({
  country,
  guesses,
  hintsUsed,
  roundIndex,
  totalRounds,
  score,
  done,
  solved,
  skipped = false,
  pointsEarned,
  busy = false,
  onGuess,
  onUnlockHint,
  onSkip,
  onNext,
  nextLabel = 'Next country',
  topSlot,
  fit = false,
}: {
  country: CountryEntry;
  guesses: OutlineGuess[];
  hintsUsed: number;
  roundIndex: number;
  totalRounds: number | null;
  score: number;
  done: boolean;
  solved: boolean;
  skipped?: boolean;
  pointsEarned: number;
  busy?: boolean;
  onGuess: (guess: string) => void;
  onUnlockHint: () => void;
  onSkip?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  topSlot?: React.ReactNode;
  /** Fill the parent's height (no page scrolling): the map shrinks to leave room for everything else. */
  fit?: boolean;
}) {
  const { playSound, triggerHaptic } = useSound();
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setQuery('');
      setHighlightIdx(0);
      setConfirmSkip(false);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [country.code, roundIndex, guesses.length]);

  const guessedCodes = useMemo(() => new Set(guesses.map((g) => g.code).filter(Boolean) as string[]), [guesses]);
  const suggestions = useMemo(
    () => searchCountries(query, 10).filter((c) => !guessedCodes.has(c.code)).slice(0, 6),
    [query, guessedCodes]
  );

  const clampedHighlight = suggestions.length > 0 ? Math.min(highlightIdx, suggestions.length - 1) : 0;

  const submit = (raw: string) => {
    const clean = raw.trim();
    if (!clean || busy || done) return;
    setConfirmSkip(false);
    playSound('click_pallo');
    onGuess(clean);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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

  const path = COUNTRY_OUTLINES[country.code] ?? '';
  const pattern = useMemo(() => outlineLetterPattern(country.name), [country.name]);
  const displayCapital = outlineDisplayCapital(country);
  const neighborHint = useMemo(() => outlineNeighborHint(country), [country]);
  const hintCost = hintsUsed === 0 ? 60 : hintsUsed === 1 ? 80 : 100;
  const hintLabel = hintsUsed === 0 ? 'Region' : hintsUsed === 1 ? 'Capital' : 'Neighbor';

  return (
    <div className={cn('mx-auto flex w-full max-w-md flex-col', fit ? 'min-h-0 flex-1 gap-2' : 'gap-3.5 pb-6')}>
      {topSlot && <div className="shrink-0">{topSlot}</div>}

      {/* Top status strip */}
      <div className="flex shrink-0 items-center justify-between gap-2 text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-0.5">
          <span className="numeral font-black">
            {totalRounds ? `${roundIndex + 1}/${totalRounds}` : `#${roundIndex + 1}`}
          </span>
          <span className="text-ink-soft">· {guesses.length}/{OUTLINE_MAX_TRIES} tries</span>
        </span>
        <span className="numeral rounded-full border-[1.5px] border-ink bg-ink px-2.5 py-0.5 text-paper">
          {score.toLocaleString()} pts
        </span>
      </div>

      {/* Riso Cartographer Atlas Plate */}
      <div className={cn('sheet board-paper game-stage flex flex-col overflow-hidden rounded-2xl border-2 border-ink bg-card !p-0 shadow-print', fit && 'min-h-[8rem] flex-1')}>
        <div className={cn('relative flex flex-col bg-paper', fit ? 'min-h-0 flex-1 p-2' : 'p-3')}>
          <svg
            viewBox="0 0 240 200"
            className={cn('mx-auto w-full max-w-[20rem]', fit ? 'min-h-0 flex-1' : 'h-44 sm:h-48')}
            role="img"
            aria-label={done ? `${country.name} outline` : 'Mystery country outline'}
          >
            {/* Subtle atlas gridlines */}
            {[40, 80, 120, 160].map((y) => (
              <line key={`h-${y}`} x1="0" y1={y} x2="240" y2={y} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 4" />
            ))}
            {[48, 96, 144, 192].map((x) => (
              <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="200" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 4" />
            ))}
            <path
              key={country.code}
              d={path}
              className={cn(
                'animate-press-in stroke-ink transition-colors duration-300',
                done ? (solved ? 'fill-kelly' : skipped ? 'fill-ink-soft' : 'fill-tomato') : 'fill-ink'
              )}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>

          {/* Default free Wordle-style letter count & word spaces clue */}
          <div
            className="mt-1.5 flex shrink-0 flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-1"
            aria-label={`Letter pattern: ${pattern.words.join(' then ')} letters`}
          >
            {pattern.rawWords.map((word, wIdx) => {
              const letters = word.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '').split('');
              if (!letters.length) return null;
              return (
                <span key={`${word}-${wIdx}`} className="inline-flex items-center gap-[3px]">
                  {letters.map((ch, lIdx) => (
                    <span
                      key={lIdx}
                      className={cn(
                        'inline-flex items-center justify-center rounded-[3px] font-display text-[0.72rem] font-black uppercase leading-none transition-colors',
                        done
                          ? solved
                            ? 'h-5 w-[0.95rem] border border-ink bg-kelly text-on-kelly'
                            : skipped
                              ? 'h-5 w-[0.95rem] border border-ink/50 bg-paper-sunk text-ink'
                              : 'h-5 w-[0.95rem] border border-ink bg-tomato text-on-tomato'
                          : 'h-4 w-3.5 border-b-[2.5px] border-ink/85 bg-transparent'
                      )}
                    >
                      {done ? ch : ''}
                    </span>
                  ))}
                </span>
              );
            })}
            {!done && (
              <span className="numeral rounded-full border border-ink/25 bg-card px-1.5 py-0.5 text-[0.62rem] font-black text-ink-soft">
                {pattern.words.join(' · ')}
              </span>
            )}
          </div>

          {/* Progressive hints revealed inside plate footer: 1=Region, 2=Capital, 3=One Neighbor */}
          {(hintsUsed > 0 || done) && (
            <div className="mt-1.5 flex shrink-0 flex-wrap items-center justify-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink/25 bg-card px-2.5 py-0.5 text-[0.68rem] font-extrabold text-ink">
                <Globe2 className="h-3 w-3 text-kelly" /> {country.region}
              </span>
              {(hintsUsed >= 2 || done) && (
                <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink/25 bg-card px-2.5 py-0.5 text-[0.68rem] font-extrabold text-ink">
                  Capital: {displayCapital}
                </span>
              )}
              {(hintsUsed >= 3 || done) && (
                <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink/25 bg-card px-2.5 py-0.5 text-[0.68rem] font-extrabold text-ink">
                  <MapPin className="h-3 w-3 text-cobalt" /> {neighborHint}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Hint + Skip Controls or Reveal Banner */}
        <div className={cn('shrink-0 border-t-2 border-ink bg-card', fit ? 'px-3 py-2' : 'p-3')}>
          {done ? (
            <div className="flex items-center gap-3">
              <div className="h-9 w-14 shrink-0 overflow-hidden rounded border-[1.5px] border-ink bg-paper-sunk">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/flags/${country.code.toLowerCase()}.svg`}
                  alt={country.name}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 font-display text-lg font-black leading-tight">
                  {solved ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-kelly">
                      <Check className="h-4 w-4" strokeWidth={3} /> +{pointsEarned}
                    </span>
                  ) : skipped ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-ink-soft">
                      <FastForward className="h-4 w-4" /> Skipped
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 text-tomato">
                      <X className="h-4 w-4" strokeWidth={3} /> Missed
                    </span>
                  )}
                  <span className="min-w-0 truncate text-ink">{country.name}</span>
                </p>
                <p className={cn('mt-0.5 text-[0.72rem] font-semibold leading-snug text-ink-soft', fit ? 'line-clamp-1' : 'line-clamp-2')}>{country.fact}</p>
              </div>
              {onNext && (
                <button
                  type="button"
                  onClick={onNext}
                  className="btn-press h-10 shrink-0 bg-kelly px-3 text-xs text-on-kelly [--press:2px]"
                >
                  {nextLabel}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-ink-soft">
                  {OUTLINE_MAX_TRIES - guesses.length} left
                </span>
                {onSkip && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (!confirmSkip) {
                        playSound('pop_tap');
                        setConfirmSkip(true);
                        return;
                      }
                      playSound('cancel');
                      setConfirmSkip(false);
                      onSkip();
                    }}
                    className={cn(
                      'inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-xs font-extrabold transition-colors disabled:opacity-40',
                      confirmSkip
                        ? 'border-ink bg-tomato text-on-tomato'
                        : 'border-ink/30 bg-paper text-ink-soft hover:border-ink hover:text-ink'
                    )}
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    {confirmSkip ? 'Skip? (0 pts)' : 'Skip'}
                  </button>
                )}
              </div>

              {hintsUsed < 3 ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setConfirmSkip(false);
                    playSound('pop_tap');
                    triggerHaptic('light');
                    onUnlockHint();
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun/25 px-3 text-xs font-extrabold text-ink transition-colors hover:bg-sun hover:text-on-sun disabled:opacity-40"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  Hint: {hintLabel} (−{hintCost})
                </button>
              ) : (
                <span className="text-xs font-bold text-ink-soft">All hints unlocked</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Autocomplete Search Input */}
      {!done && (
        <div className="relative shrink-0">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              <input
                ref={inputRef}
                value={query}
                disabled={busy}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (confirmSkip) setConfirmSkip(false);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Type a country name…"
                className={cn('w-full rounded-xl border-2 border-ink bg-card pl-9 pr-3 text-base font-bold outline-none placeholder:font-normal placeholder:text-ink-soft focus-visible:border-kelly disabled:opacity-60', fit ? 'h-11' : 'h-12')}
                autoComplete="off"
                aria-label="Guess country outline"
              />
            </div>
            <button
              type="button"
              disabled={busy || !query.trim()}
              onClick={() => submit(suggestions[clampedHighlight]?.name ?? query.trim())}
              className={cn('btn-press shrink-0 bg-kelly px-4 text-sm text-on-kelly [--press:3px]', fit ? 'h-11' : 'h-12')}
            >
              Guess
            </button>
          </div>

          {suggestions.length > 0 && (
            <ul className="absolute inset-x-0 bottom-full z-30 mb-1.5 overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print-sm">
              {suggestions.map((c, idx) => (
                <li key={c.code}>
                  <button
                    type="button"
                    onClick={() => submit(c.name)}
                    className={cn(
                      'flex w-full items-center justify-between px-3.5 py-2 text-left text-sm font-bold transition-colors',
                      idx === clampedHighlight ? 'bg-kelly text-on-kelly' : 'text-ink hover:bg-ink/[0.06]'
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

      {/* 6-slot Compass Radar History Table */}
      <div className={cn('shrink-0', fit ? 'space-y-1' : 'space-y-1.5')} aria-label="Guess radar history">
        {Array.from({ length: OUTLINE_MAX_TRIES }, (_, i) => {
          const g = guesses[i];
          if (!g) {
            return (
              <div
                key={`empty-${i}`}
                className={cn('flex items-center justify-center rounded-lg border-2 border-dashed border-ink/20 bg-paper-sunk/40 text-xs font-bold text-ink-soft/60', fit ? 'h-8' : 'h-10')}
              >
                {i + 1}
              </div>
            );
          }
          return (
            <div
              key={`${g.code}-${i}`}
              className={cn(
                fit ? 'h-8' : 'h-11',
                'animate-press-in relative flex items-center gap-2 overflow-hidden rounded-lg border-2 border-ink px-3 text-xs font-extrabold shadow-print-sm',
                g.correct ? 'bg-kelly text-on-kelly' : 'bg-card text-ink'
              )}
            >
              {!g.correct && (
                <div
                  className={cn(
                    'pointer-events-none absolute inset-y-0 left-0 opacity-20',
                    g.proximity >= 80 ? 'bg-kelly' : g.proximity >= 50 ? 'bg-sun' : 'bg-cobalt'
                  )}
                  style={{ width: `${g.proximity}%` }}
                  aria-hidden
                />
              )}
              <span className="relative z-10 min-w-0 flex-1 truncate font-display text-sm font-black">
                {g.guess}
              </span>
              <span className="numeral relative z-10 shrink-0 text-[0.72rem]">
                {g.correct ? '0 km' : `${g.km.toLocaleString()} km`}
              </span>
              <span
                className={cn(
                  'relative z-10 inline-flex shrink-0 items-center gap-1 rounded border-[1.5px] border-ink px-1.5 py-0.5 text-[0.66rem] font-black',
                  g.correct ? 'bg-paper text-ink' : 'bg-sun text-on-sun'
                )}
              >
                <span>{g.arrow}</span>
                <span>{g.bearing}</span>
              </span>
              <span className="numeral relative z-10 w-8 shrink-0 text-right text-[0.7rem]">
                {g.proximity}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
