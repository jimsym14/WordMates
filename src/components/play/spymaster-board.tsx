'use client';

import type { SpyCardClient, SpyCardRole } from '@/lib/play/spymaster';
import { cn } from '@/lib/utils';

const ROLE_SYMBOL: Record<SpyCardRole, string> = {
  cobalt: 'C',
  pink: 'P',
  neutral: '·',
  retraction: '✕',
};

const ROLE_LABEL: Record<SpyCardRole, string> = {
  cobalt: 'Cobalt',
  pink: 'Pink',
  neutral: 'Neutral',
  retraction: 'Retraction',
};

function revealedClasses(role: SpyCardRole) {
  if (role === 'cobalt') return 'bg-cobalt text-on-cobalt border-ink';
  if (role === 'pink') return 'bg-pink text-on-pink border-ink';
  if (role === 'retraction') return 'bg-tomato text-on-tomato border-ink';
  return 'bg-paper-sunk text-ink-soft border-ink/45';
}

function chiefTintClasses(role: SpyCardRole) {
  if (role === 'cobalt') return 'bg-cobalt/20 border-cobalt text-ink';
  if (role === 'pink') return 'bg-pink/20 border-pink text-ink';
  if (role === 'retraction') return 'bg-tomato/25 border-tomato text-ink';
  return 'bg-paper-sunk/70 border-ink/30 text-ink-soft';
}

function badgeClasses(role: SpyCardRole, revealed: boolean) {
  if (revealed) {
    if (role === 'neutral') return 'border-ink/30 bg-card/80 text-ink-soft';
    return 'border-current/40 bg-card/20 text-current';
  }
  if (role === 'cobalt') return 'border-ink bg-cobalt text-on-cobalt';
  if (role === 'pink') return 'border-ink bg-pink text-on-pink';
  if (role === 'retraction') return 'border-ink bg-tomato text-on-tomato';
  return 'border-ink/30 bg-paper text-ink-soft';
}

/**
 * Reusable 5×5 Press Desk board using semantic WordMates tokens and `.game-tile`.
 * Unmistakable role symbols (`C`, `P`, `·`, `✕`) keep colorblind and monochrome themes crisp.
 */
export function SpymasterBoard({
  cards,
  isChiefView = false,
  canSelect = false,
  selectedIndex = null,
  marks = {},
  names = {},
  onSelect,
  className,
}: {
  cards: SpyCardClient[];
  isChiefView?: boolean;
  canSelect?: boolean;
  selectedIndex?: number | null;
  marks?: Record<string, number[]>;
  names?: Record<string, string>;
  onSelect?: (index: number) => void;
  className?: string;
}) {
  const marksByIndex: string[][] = Array.from({ length: 25 }, () => []);
  for (const [uid, idxs] of Object.entries(marks)) {
    if (!Array.isArray(idxs)) continue;
    const init = (names[uid] ?? '?').trim().slice(0, 1).toUpperCase() || '?';
    for (const i of idxs) {
      if (i >= 0 && i < 25) marksByIndex[i].push(init);
    }
  }

  return (
    <div
      className={cn('grid grid-cols-5 gap-1.5 sm:gap-2', className)}
      role="grid"
      aria-label="Press Desk 5 by 5 board"
    >
      {cards.map((card, idx) => {
        const showRole = card.revealed || (isChiefView && card.role !== null);
        const role = card.role;
        const isSelected = selectedIndex === idx;
        const interactive = Boolean(canSelect && !card.revealed && onSelect);
        const pings = marksByIndex[idx] ?? [];

        return (
          <button
            key={`${card.word}-${idx}`}
            type="button"
            disabled={!interactive && !card.revealed}
            onClick={() => {
              if (interactive) onSelect?.(idx);
            }}
            aria-label={
              card.revealed && role
                ? `${card.word}, revealed ${ROLE_LABEL[role]}`
                : showRole && role
                  ? `${card.word}, keycard ${ROLE_LABEL[role]}`
                  : card.word
            }
            aria-pressed={interactive ? isSelected : undefined}
            className={cn(
              'game-tile relative flex min-h-[3.35rem] flex-col items-center justify-center overflow-hidden px-1 py-1.5 text-center transition-transform duration-150 sm:min-h-[4.35rem] sm:px-2',
              card.revealed && role
                ? revealedClasses(role)
                : showRole && role
                  ? chiefTintClasses(role)
                  : 'bg-card text-ink border-ink',
              interactive && 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0',
              !interactive && !card.revealed && 'cursor-default',
              isSelected && 'ring-2 ring-ink ring-offset-1 ring-offset-paper -translate-y-0.5',
              card.revealed && 'opacity-90',
            )}
          >
            {/* Role badge for Chiefs or revealed cards */}
            {showRole && role && (
              <span
                aria-hidden
                className={cn(
                  'absolute right-1 top-1 grid h-3.5 w-3.5 place-items-center rounded-[3px] border text-[0.52rem] font-black leading-none sm:h-4 sm:w-4 sm:text-[0.6rem]',
                  badgeClasses(role, card.revealed),
                )}
              >
                {ROLE_SYMBOL[role]}
              </span>
            )}

            {/* Word label */}
            <span
              className={cn(
                'w-full break-words font-display font-black uppercase leading-[1.08] tracking-tight',
                card.word.length >= 10
                  ? 'text-[0.52rem] sm:text-[0.68rem]'
                  : card.word.length >= 8
                    ? 'text-[0.58rem] sm:text-[0.74rem]'
                    : 'text-[0.66rem] sm:text-[0.82rem]',
                card.revealed && role === 'neutral' && 'line-through decoration-1',
              )}
            >
              {card.word}
            </span>

            {/* Teammate mark pips (unrevealed cards only) */}
            {!card.revealed && pings.length > 0 && (
              <span className="absolute bottom-0.5 left-0.5 flex flex-wrap gap-0.5" aria-hidden>
                {pings.slice(0, 4).map((ch, pIdx) => (
                  <span
                    key={pIdx}
                    className="grid h-3 w-3 place-items-center rounded-full border border-ink bg-sun text-[0.46rem] font-black leading-none text-on-sun"
                  >
                    {ch}
                  </span>
                ))}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
