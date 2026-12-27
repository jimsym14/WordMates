'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Flame, Heart, Send } from 'lucide-react';

import { BOMB_ALPHABET, type BombTier } from '@/lib/play/bomb';
import { cn } from '@/lib/utils';

import { GameClockBar, GameHudBar, GamePanel, GameStage } from './game-surface';

const TIER_META: Record<BombTier, { label: string; cls: string }> = {
  common: { label: 'Warm', cls: 'bg-sun text-on-sun' },
  spicy: { label: 'Spicy', cls: 'bg-pink text-on-pink' },
  hot: { label: 'Hot metal', cls: 'bg-tomato text-on-tomato' },
};

/**
 * Shared Hot Type (Word Bomb) stage used by both online Party/Bot rooms
 * and the instant client-side Solo Survival mode (`/hot-type`).
 */
export function BombStage({
  syllable,
  tier,
  remainingMs,
  totalMs,
  paused = false,
  isMyTurn,
  activeName,
  typingPreview = '',
  draft,
  onDraftChange,
  onSubmit,
  error,
  busy = false,
  shake = false,
  hearts,
  maxHearts,
  score,
  streak,
  lettersHit,
  rackFlash = false,
  recentWords = [],
  topSlot,
  bottomSlot,
}: {
  syllable: string;
  tier: BombTier;
  remainingMs: number;
  totalMs: number;
  paused?: boolean;
  isMyTurn: boolean;
  activeName: string;
  typingPreview?: string;
  draft: string;
  onDraftChange: (v: string) => void;
  onSubmit: () => void;
  error?: string | null;
  busy?: boolean;
  shake?: boolean;
  hearts: number;
  maxHearts: number;
  score: number;
  streak: number;
  lettersHit: string[];
  rackFlash?: boolean;
  recentWords?: string[];
  topSlot?: React.ReactNode;
  bottomSlot?: React.ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isMyTurn && !paused) {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isMyTurn, paused, syllable]);

  const hitSet = useMemo(() => new Set(lettersHit.map((c) => c.toUpperCase())), [lettersHit]);
  const tierMeta = TIER_META[tier];
  const urgent = !paused && totalMs > 0 && remainingMs / totalMs <= 0.32;

  const displayedText = (isMyTurn ? draft : typingPreview).toUpperCase();
  const sylUpper = syllable.toUpperCase();
  const matchIdx = sylUpper ? displayedText.indexOf(sylUpper) : -1;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3 pb-6">
      {topSlot}

      <GameStage
        accent={urgent ? 'tomato' : tier === 'spicy' ? 'pink' : 'sun'}
        className="space-y-3.5"
        header={
          <GameHudBar
            left={
              <div className="flex items-center gap-1" aria-label={`${hearts} of ${maxHearts} hearts`}>
                {Array.from({ length: maxHearts }, (_, i) => (
                  <Heart
                    key={i}
                    className={cn(
                      'h-4 w-4 transition-transform',
                      i < hearts ? 'fill-tomato text-tomato scale-100' : 'text-ink/25 scale-90',
                    )}
                  />
                ))}
                {streak >= 2 && (
                  <span className="game-pill ml-1 bg-sun text-on-sun">
                    <Flame className="h-3 w-3" /> {streak}×
                  </span>
                )}
              </div>
            }
            right={
              <>
                <span className={cn('game-pill uppercase', tierMeta.cls)}>{tierMeta.label}</span>
                <span className="game-pill numeral bg-ink text-on-ink">{score.toLocaleString()} pts</span>
              </>
            }
          />
        }
      >
        {/* Sizzling Fuse Bar */}
        <GameClockBar
          remainingMs={remainingMs}
          totalMs={totalMs}
          paused={paused}
          urgentRatio={0.32}
          accentClass={tier === 'hot' ? 'bg-tomato' : tier === 'spicy' ? 'bg-pink' : 'bg-sun'}
        />

        {/* Letterpress Syllable Slug */}
        <div className="flex flex-col items-center gap-2 py-2 text-center">
          <p className="text-[0.72rem] font-extrabold uppercase tracking-wide text-ink-soft">
            {isMyTurn ? 'Your turn — type a word containing' : `${activeName} is holding the hot slug`}
          </p>
          <div
            key={`${syllable}-${isMyTurn ? 'me' : activeName}`}
            className={cn(
              'animate-stamp-in inline-flex min-w-[7.5rem] items-center justify-center rounded-xl border-2 border-ink bg-ink px-6 py-3 font-display text-4xl font-black tracking-[0.22em] text-on-ink shadow-[4px_4px_0_hsl(var(--tomato))] sm:text-5xl',
              urgent && 'animate-pulse',
              shake && 'translate-x-1',
            )}
          >
            {sylUpper || '…'}
          </div>
        </div>

        {/* Live Mirror Highlight Strip (shows syllable glowing kelly green inside word) */}
        <div className="flex min-h-[2.25rem] items-center justify-center">
          {displayedText ? (
            <div className="game-panel inline-flex max-w-full items-center overflow-hidden px-3 py-1 font-display text-base font-black tracking-widest sm:text-lg">
              {matchIdx >= 0 ? (
                <>
                  <span>{displayedText.slice(0, matchIdx)}</span>
                  <span className="mx-[1px] rounded bg-kelly px-1 text-on-kelly">
                    {displayedText.slice(matchIdx, matchIdx + sylUpper.length)}
                  </span>
                  <span>{displayedText.slice(matchIdx + sylUpper.length)}</span>
                </>
              ) : (
                <span className="truncate opacity-80">{displayedText}</span>
              )}
            </div>
          ) : (
            <span className="text-xs font-semibold text-ink-soft">
              {isMyTurn ? '3+ letters · no repeats' : 'Watching live…'}
            </span>
          )}
        </div>

        {/* Input Form (enabled only on your turn) */}
        {isMyTurn && (
          <form
            className={cn('space-y-1.5 transition-transform', shake && 'row-shake')}
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={draft}
                disabled={paused || busy}
                onChange={(e) => onDraftChange(e.target.value.replace(/[^a-zA-Z]/g, '').slice(0, 24))}
                placeholder={`Word with ${sylUpper}…`}
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="game-panel h-12 min-w-0 flex-1 px-3.5 font-display text-lg font-extrabold uppercase tracking-wider outline-none placeholder:font-body placeholder:text-sm placeholder:normal-case placeholder:tracking-normal placeholder:text-ink-soft focus-visible:border-cobalt"
                aria-label={`Enter a word containing ${sylUpper}`}
              />
              <button
                type="submit"
                disabled={paused || busy || draft.trim().length < 3}
                className="btn-press h-12 shrink-0 bg-tomato px-4 text-sm text-on-tomato [--press:3px]"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Stamp</span>
              </button>
            </div>
            {error && (
              <p className="text-center text-xs font-extrabold text-tomato" role="alert">
                {error}
              </p>
            )}
          </form>
        )}
      </GameStage>

      {/* 20-letter Alphabet Bonus Rack */}
      <GamePanel className="relative p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="kicker text-[0.7rem]">Alphabet Rack ({hitSet.size}/{BOMB_ALPHABET.length})</span>
          <span className="text-[0.66rem] font-bold text-ink-soft">Clear all → +1 ♥ &amp; +300</span>
        </div>
        <div className="grid grid-cols-10 gap-1">
          {BOMB_ALPHABET.map((letter) => {
            const lit = hitSet.has(letter);
            return (
              <span
                key={letter}
                className={cn(
                  'grid h-7 place-items-center rounded border-[1.5px] font-display text-xs font-black transition-colors',
                  lit
                    ? 'border-ink bg-kelly text-on-kelly'
                    : 'border-ink/25 bg-paper text-ink-soft',
                )}
              >
                {letter}
              </span>
            );
          })}
        </div>
        {rackFlash && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-[inherit] bg-kelly/20">
            <span className="stamp animate-stamp-in bg-kelly px-3 py-1 text-base text-on-kelly">
              Rack cleared! +300
            </span>
          </div>
        )}
      </GamePanel>

      {/* Recent Words Strip */}
      {recentWords.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {recentWords.slice(-8).reverse().map((w, i) => (
            <span
              key={`${w}-${i}`}
              className="game-pill bg-paper-sunk font-display text-[0.68rem] uppercase tracking-wide"
            >
              {w}
            </span>
          ))}
        </div>
      )}

      {bottomSlot}
    </div>
  );
}
