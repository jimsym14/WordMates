'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Lightbulb, RotateCcw, Shuffle, Sparkles } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import {
  CONNECTIONS_HINT_PENALTY,
  CONNECTIONS_MAX_MISTAKES,
  type ConnectionsGroup,
} from '@/lib/play/connections';
import { cn } from '@/lib/utils';

import { GameHudBar, GameStage } from './game-surface';

/**
 * Shared theme-faithful 4×4 Connections board used by both `/headlines` (Daily & Archive)
 * and `/play/[id]` (Solo, Vs Bot, 1v1 Duel).
 * All group colors flow strictly through `.game-band-0..3` & `--game-*` CSS tokens.
 */
export function ConnectionsBoard({
  title,
  tiles,
  solvedGroups,
  mistakes,
  score,
  hintWords = null,
  hintUsed = false,
  done = false,
  won = false,
  busy = false,
  feedback = null,
  shake = false,
  onSubmit,
  onHint,
  onNext,
  nextLabel = 'See results',
  topSlot,
  bottomSlot,
}: {
  title: string;
  tiles: string[];
  solvedGroups: ConnectionsGroup[];
  mistakes: number;
  score: number;
  hintWords?: [string, string] | null;
  hintUsed?: boolean;
  done?: boolean;
  won?: boolean;
  busy?: boolean;
  feedback?: { text: string; tone: 'good' | 'warn' | 'bad' } | null;
  shake?: boolean;
  onSubmit: (words: string[]) => void;
  onHint?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  topSlot?: React.ReactNode;
  bottomSlot?: React.ReactNode;
}) {
  const { playSound, triggerHaptic } = useSound();
  const [selected, setSelected] = useState<string[]>([]);
  const [order, setOrder] = useState<string[]>(tiles);
  const tilesKey = tiles.join('|');

  useEffect(() => {
    setOrder(tiles);
    setSelected([]);
    // Key on tilesKey so parent refreshes / hint updates don't wipe manual Shuffle order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tilesKey]);

  const solvedWordSet = useMemo(() => {
    const s = new Set<string>();
    for (const g of solvedGroups) {
      for (const w of g.words) s.add(w);
    }
    return s;
  }, [solvedGroups]);

  const remainingTiles = useMemo(
    () => order.filter((w) => !solvedWordSet.has(w)),
    [order, solvedWordSet],
  );

  // Drop any selected tile that just got solved.
  useEffect(() => {
    setSelected((prev) => {
      const next = prev.filter((w) => !solvedWordSet.has(w));
      return next.length === prev.length ? prev : next;
    });
  }, [solvedWordSet]);

  const toggleTile = useCallback(
    (word: string) => {
      if (done || busy || solvedWordSet.has(word)) return;
      setSelected((prev) => {
        if (prev.includes(word)) {
          playSound('click_pallo');
          return prev.filter((w) => w !== word);
        }
        if (prev.length >= 4) return prev;
        playSound('click_pallo');
        triggerHaptic('light');
        return [...prev, word];
      });
    },
    [done, busy, solvedWordSet, playSound, triggerHaptic],
  );

  const shuffleRemaining = useCallback(() => {
    playSound('pop_tap');
    setOrder((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
  }, [playSound]);

  const handleSubmit = useCallback(() => {
    if (done || busy || selected.length !== 4) return;
    onSubmit(selected);
  }, [done, busy, selected, onSubmit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter' && selected.length === 4) {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === 'Escape' && selected.length > 0) {
        e.preventDefault();
        setSelected([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, selected.length, handleSubmit]);

  const hintSet = useMemo(() => new Set(hintWords ?? []), [hintWords]);
  const mistakesLeft = Math.max(0, CONNECTIONS_MAX_MISTAKES - mistakes);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3 pb-6">
      {topSlot}

      <GameStage
        accent="cobalt"
        className="space-y-3"
        header={
          <GameHudBar
            left={
              <span className="font-display text-sm font-black leading-none text-ink">
                {title}
              </span>
            }
            right={
              <>
                <span className="game-pill bg-card text-ink">
                  <span className="flex items-center gap-1" aria-label={`${mistakesLeft} mistakes remaining`}>
                    {Array.from({ length: CONNECTIONS_MAX_MISTAKES }, (_, i) => (
                      <span
                        key={i}
                        className={cn(
                          'h-2.5 w-2.5 rounded-full border-[1.5px] border-ink transition-colors',
                          i < mistakesLeft ? 'bg-ink' : 'bg-paper-sunk opacity-40',
                        )}
                      />
                    ))}
                  </span>
                </span>
                <span className="game-pill numeral bg-ink text-on-ink">
                  {score.toLocaleString()} pts
                </span>
              </>
            }
          />
        }
      >
        {/* Solved / Revealed Category Bands */}
        {solvedGroups.length > 0 && (
          <div className="space-y-1.5">
            {solvedGroups.map((g) => (
              <div
                key={g.tier}
                className={cn(
                  `game-band-${g.tier}`,
                  'animate-press-in flex flex-col items-center justify-center rounded-xl border-2 px-3 py-2.5 text-center shadow-print-sm',
                )}
              >
                <p className="flex items-center gap-1.5 font-display text-sm font-black uppercase leading-tight tracking-wide">
                  <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={3} />
                  {g.title}
                </p>
                <p className="mt-0.5 text-[0.72rem] font-extrabold uppercase tracking-wide opacity-90">
                  {g.words.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Remaining 4×4 Tile Grid */}
        {remainingTiles.length > 0 && (
          <div
            className={cn('grid grid-cols-4 gap-1.5 sm:gap-2', shake && 'row-shake')}
            role="group"
            aria-label="Headline tiles"
          >
            {remainingTiles.map((word) => {
              const isSelected = selected.includes(word);
              const isHinted = hintSet.has(word);
              const longWord = word.length >= 9;
              return (
                <button
                  key={word}
                  type="button"
                  disabled={done || busy}
                  onClick={() => toggleTile(word)}
                  data-selected={isSelected ? 'true' : undefined}
                  aria-pressed={isSelected}
                  className={cn(
                    'game-tile relative flex h-14 min-w-0 items-center justify-center px-1 text-center font-display font-black uppercase leading-tight sm:h-16 sm:px-2',
                    longWord ? 'text-[0.58rem] sm:text-[0.72rem]' : 'text-[0.68rem] sm:text-[0.8rem]',
                    isHinted && !isSelected && 'ring-2 ring-sun ring-offset-1 ring-offset-paper',
                  )}
                >
                  {isHinted && !isSelected && (
                    <span
                      aria-hidden
                      className="absolute right-1 top-1 h-2 w-2 rounded-full border border-ink bg-sun"
                    />
                  )}
                  <span className="break-words">{word}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Feedback Line */}
        {feedback && (
          <p
            role="status"
            className={cn(
              'game-panel animate-stamp-in mx-auto w-fit px-3 py-1 text-xs font-black',
              feedback.tone === 'good' && 'bg-kelly text-on-kelly',
              feedback.tone === 'warn' && 'bg-sun text-on-sun',
              feedback.tone === 'bad' && 'bg-tomato text-on-tomato',
            )}
          >
            {feedback.text}
          </p>
        )}

        {/* Action Strip */}
        {!done ? (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={busy || remainingTiles.length <= 1}
                onClick={shuffleRemaining}
                className="btn-press h-9 bg-card px-3 text-xs [--press:2px]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Shuffle</span>
              </button>
              <button
                type="button"
                disabled={busy || selected.length === 0}
                onClick={() => {
                  playSound('click_pallo');
                  setSelected([]);
                }}
                className="btn-press h-9 bg-card px-3 text-xs [--press:2px]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
              {onHint && (
                <button
                  type="button"
                  disabled={busy || hintUsed || solvedGroups.length >= 4}
                  onClick={() => {
                    playSound('pop_tap');
                    onHint();
                  }}
                  className="btn-press h-9 bg-sun px-2.5 text-xs text-on-sun [--press:2px] disabled:opacity-50"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>{hintUsed ? 'Hint used' : `Hint (−${CONNECTIONS_HINT_PENALTY})`}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={busy || selected.length !== 4}
              onClick={handleSubmit}
              className="btn-press h-10 bg-cobalt px-4 text-xs text-on-cobalt [--press:3px] sm:text-sm"
            >
              Submit ({selected.length}/4)
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 border-t border-dashed border-ink/25 pt-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
              <Sparkles className="h-4 w-4 text-cobalt" />
              {won ? 'Clean front page!' : 'Full reveal shown above'}
            </span>
            {onNext && (
              <button
                type="button"
                onClick={onNext}
                className="btn-press h-9 bg-cobalt px-4 text-xs text-on-cobalt [--press:2px]"
              >
                {nextLabel} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </GameStage>

      {bottomSlot}
    </div>
  );
}
