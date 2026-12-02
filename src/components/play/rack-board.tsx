'use client';

import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { CornerDownLeft, Delete, Shuffle } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import type { RackBoard as RackBoardT } from '@/lib/play/engine';
import { cn } from '@/lib/utils';

import { FoundList, LetterTile, useVerdict, VerdictChip, type BoardProps } from './board-kit';

/**
 * Rack: tap (or type) letters from the six on the rack, Enter to score the word.
 * The word row stays neutral while you build: it only turns green once a word counts.
 * Tap a letter in the word to take it back out. Tapping a used tile on the rack does nothing.
 */
export function RackBoard({ board, found, team, disabled, onWord }: BoardProps<RackBoardT>) {
  const { playCue, playSound } = useSound();
  const { chip, show } = useVerdict();
  const [order, setOrder] = useState(() => board.letters.map((_, i) => i));
  const [picked, setPicked] = useState<number[]>([]); // indexes into board.letters
  const [shake, setShake] = useState(0);
  const [scored, setScored] = useState<{ id: number; word: string } | null>(null);
  const word = picked.map((i) => board.letters[i]).join('');

  const unpick = useCallback(
    (pos: number) => {
      if (disabled || pos >= picked.length) return;
      playCue({ kind: 'erase' });
      setPicked((p) => p.filter((_, k) => k !== pos));
    },
    [disabled, picked.length, playCue]
  );

  const pick = useCallback(
    (i: number) => {
      if (disabled) return;
      if (picked.includes(i)) return; // a used tile stays put; take letters out from the word row
      setScored(null);
      playCue({ kind: 'type', index: picked.length });
      setPicked((p) => [...p, i]);
    },
    [disabled, picked, playCue]
  );

  const clear = useCallback(() => {
    if (!picked.length) return;
    playCue({ kind: 'erase' });
    setPicked([]);
  }, [picked.length, playCue]);

  const back = useCallback(() => {
    if (!picked.length) return;
    playCue({ kind: 'erase' });
    setPicked((p) => p.slice(0, -1));
  }, [picked.length, playCue]);

  const shuffle = useCallback(() => {
    playSound('click_pallo');
    setOrder((o) => [...o].sort(() => Math.random() - 0.5));
  }, [playSound]);

  const submit = useCallback(async () => {
    if (disabled || !word) return;
    if (word.length < 3) {
      show(word, 'short');
      setShake((s) => s + 1);
      return;
    }
    const w = word;
    const v = await onWord(w);
    show(w, v);
    if (v === 'ok') {
      setScored({ id: Date.now(), word: w });
      setPicked([]);
    } else setShake((s) => s + 1);
  }, [disabled, word, onWord, show]);

  // The green "it counted" row fades after a moment.
  useEffect(() => {
    if (!scored) return;
    const t = window.setTimeout(() => setScored(null), 650);
    return () => window.clearTimeout(t);
  }, [scored]);

  // Physical keyboard: letters pick the first free matching tile.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        void submit();
      } else if (e.key === 'Backspace') back();
      else if (e.key === 'Escape') clear();
      else if (e.key === ' ') {
        e.preventDefault();
        shuffle();
      } else if (/^[a-z]$/i.test(e.key)) {
        const ch = e.key.toLowerCase();
        const i = order.find((j) => board.letters[j] === ch && !picked.includes(j));
        if (i !== undefined) pick(i);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, submit, back, clear, shuffle, order, board.letters, picked, pick]);

  return (
    <div className="flex flex-col items-center gap-3">
      <VerdictChip chip={chip} />

      {/* The word being built. Tap a letter to take it out. */}
      <div
        key={shake}
        className={cn('flex gap-1.5', shake > 0 && 'animate-[shake_380ms_ease-in-out]')}
        role="group"
        aria-label={word ? `Current word ${word}. Tap a letter to remove it.` : 'No letters picked'}
      >
        {Array.from({ length: 6 }, (_, i) => {
          const ch = scored ? scored.word[i] : word[i];
          const good = Boolean(scored && ch);
          return (
            <button
              key={scored ? `s${scored.id}-${i}` : i}
              type="button"
              disabled={!ch || Boolean(scored) || disabled}
              onClick={() => unpick(i)}
              aria-label={ch ? `Remove ${ch.toUpperCase()}` : `Empty slot ${i + 1}`}
              className={cn(
                'tile w-[clamp(2.6rem,12vw,3.4rem)] text-[clamp(1.4rem,6vw,1.9rem)] disabled:cursor-default',
                ch && !good && 'cursor-pointer animate-[tile-boing_360ms_ease-out] hover:-translate-y-0.5',
                good && 'animate-[tile-flip_420ms_ease-out_both]'
              )}
              style={good ? ({ animationDelay: `${i * 45}ms` } as CSSProperties) : undefined}
              data-filled={ch ? 'true' : undefined}
              data-state={good ? 'correct' : undefined}
            >
              {ch ?? ''}
            </button>
          );
        })}
      </div>

      {/* The rack */}
      <div className="board-paper mt-3 flex gap-2 rounded-lg border-2 border-ink bg-paper-sunk p-2.5 shadow-print-sm" role="group" aria-label="Letters">
        {order.map((i, k) => (
          <LetterTile
            key={i}
            ch={board.letters[i]}
            state={picked.includes(i) ? 'used' : 'filled'}
            onClick={() => pick(i)}
            label={picked.includes(i) ? `${board.letters[i].toUpperCase()}, in use` : undefined}
            className="w-[clamp(2.7rem,12.5vw,3.6rem)] text-[clamp(1.5rem,6.5vw,2rem)] transition-transform hover:-translate-y-0.5"
            style={{ '--d': `${k * 40}ms` } as CSSProperties}
          />
        ))}
      </div>

      <div className="mt-2 grid w-full max-w-sm grid-cols-3 gap-2">
        <button type="button" onClick={shuffle} disabled={disabled} className="btn-press h-12 bg-card [--press:3px]" aria-label="Shuffle letters (space)">
          <Shuffle className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={back}
          onDoubleClick={clear}
          disabled={disabled || !picked.length}
          className="btn-press h-12 bg-card [--press:3px]"
          aria-label="Remove last letter (double-tap or Escape clears)"
        >
          <Delete className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => void submit()}
          disabled={disabled || !word}
          className="btn-press h-12 bg-pink font-bold text-on-pink [--press:3px]"
        >
          <CornerDownLeft className="h-5 w-5" /> Enter
        </button>
      </div>

      <p className="text-xs text-ink-soft">Tap a letter in your word to take it out.</p>
      <FoundList words={found} team={team} className="mt-1 max-w-md" />
    </div>
  );
}
