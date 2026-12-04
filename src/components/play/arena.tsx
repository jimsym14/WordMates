'use client';

import { Check, Handshake } from 'lucide-react';

import { CrossedSwords } from '@/components/play/crossed-swords';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

export type ArenaMode = 'pvp' | 'co-op';

/** The headline choice in multiplayer: fight or team up, with Ranked as the switch that raises the stakes. */
export function Arena({
  mode,
  ranked,
  onChange,
}: {
  mode: ArenaMode;
  ranked: boolean;
  onChange: (mode: ArenaMode, ranked: boolean) => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const pick = (next: ArenaMode) => {
    if (next === mode) return;
    playSound('click_pallo');
    triggerHaptic('light');
    // Only Versus can be ranked.
    onChange(next, false);
  };
  const toggleRanked = () => {
    playSound(ranked ? 'quick_pop' : 'ready');
    triggerHaptic(ranked ? 'light' : 'medium');
    onChange('pvp', !ranked);
  };

  const versus = mode === 'pvp';
  const fight = versus && ranked;
  const coop = !versus;

  return (
    <div
      role="radiogroup"
      aria-label="Game mode"
      className="grid grid-cols-2 gap-3 px-1 pt-1"
    >
      {/* Versus: top picks the mode, bottom strip arms Ranked. */}
      <div
        className={cn(
          'arena arena-versus flex h-44 min-w-0 flex-col rounded-lg border-2',
          fight
            ? 'arena-ranked border-tomato bg-[hsl(230_38%_8%)] text-[hsl(45_45%_97%)]'
            : versus
              ? 'border-ink bg-cobalt text-on-cobalt'
              : 'border-ink bg-card text-ink'
        )}
        data-on={versus}
      >
        <button
          type="button"
          role="radio"
          aria-checked={versus}
          onClick={() => pick('pvp')}
          className="arena-pick relative flex min-h-0 w-full flex-1 flex-col items-center justify-between overflow-hidden pb-2.5 pt-3 text-center"
        >
          {/* Crisp riso diagonal backdrop: pink/cobalt clash at rest, creeping hazard stripes when Ranked. */}
          {!fight && (
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden
            >
              <polygon
                points="0,0 64,0 0,76"
                fill={versus ? 'hsl(var(--pink))' : 'hsl(var(--ink) / 0.05)'}
              />
              <line
                x1="64"
                y1="0"
                x2="0"
                y2="76"
                stroke={versus ? 'hsl(var(--line))' : 'hsl(var(--ink) / 0.14)'}
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
          <span
            className={cn(
              'arena-dots pointer-events-none absolute inset-0',
              fight ? 'opacity-0' : versus ? 'opacity-25' : 'opacity-10'
            )}
            aria-hidden
          />

          {/* Active stamp */}
          {versus && (
            <span
              className={cn(
                'animate-stamp-in absolute right-2 top-2 z-10 grid h-5 w-5 place-items-center rounded-full border-[1.5px] shadow-[1px_1px_0_var(--shadow-ink)]',
                fight
                  ? 'border-[hsl(45_45%_97%)] bg-tomato text-[hsl(0_0%_100%)]'
                  : 'border-ink bg-paper text-ink'
              )}
              aria-hidden
            >
              <Check className="h-3 w-3" strokeWidth={3.5} />
            </span>
          )}

          {/* Clashing V / S letter tiles */}
          <span className="relative z-10 flex flex-1 items-center justify-center" aria-hidden>
            <span
              className={cn(
                'arena-tile arena-clash-l grid place-items-center rounded-[6px] border-2 font-display font-black italic leading-none',
                fight
                  ? 'border-[hsl(45_45%_97%)] bg-tomato text-[hsl(0_0%_100%)] shadow-[2px_2px_0_hsl(230_38%_4%)]'
                  : versus
                    ? 'border-ink bg-paper text-ink shadow-[2px_2px_0_var(--shadow-ink)]'
                    : 'border-ink/80 bg-paper-sunk text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
              )}
            >
              V
            </span>
            <svg
              viewBox="0 0 18 28"
              className={cn(
                'arena-spark relative z-20 -mx-1.5 h-7 w-4 shrink-0',
                versus ? 'text-sun' : 'text-ink-soft/60'
              )}
            >
              <path
                d="M11.5 1.5 2.5 15h6l-2 11.5 9-13.5h-6l2-11.5Z"
                fill="currentColor"
                stroke={fight ? 'hsl(230 38% 8%)' : 'hsl(var(--line))'}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className={cn(
                'arena-tile arena-clash-r grid place-items-center rounded-[6px] border-2 font-display font-black italic leading-none',
                fight
                  ? 'border-[hsl(45_45%_97%)] bg-[hsl(45_45%_97%)] text-[hsl(230_38%_8%)] shadow-[2px_2px_0_hsl(230_38%_4%)]'
                  : versus
                    ? 'border-ink bg-pink text-on-pink shadow-[2px_2px_0_var(--shadow-ink)]'
                    : 'border-ink/80 bg-pink/20 text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
              )}
            >
              S
            </span>
          </span>

          <span
            className={cn(
              'relative z-10 font-display text-[1.18rem] font-black leading-none tracking-[-0.015em]',
              fight && 'fight-type'
            )}
          >
            Versus
          </span>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={ranked}
          data-active={versus}
          onClick={toggleRanked}
          className="ranked-strip arena-pick flex h-10 w-full shrink-0 items-center justify-between gap-1 px-2.5"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <CrossedSwords armed={ranked} className="arena-swords" />
            <span
              className={cn(
                'arena-ranked-word truncate px-0.5 leading-none',
                versus ? 'fight-type' : 'font-display font-extrabold italic'
              )}
            >
              Ranked
            </span>
          </span>
          <span className="ranked-knob" aria-hidden />
        </button>
      </div>

      {/* Co-op: twin print-poster silhouette, warm harmonic geometry & shared-board caption. */}
      <button
        type="button"
        role="radio"
        aria-checked={coop}
        data-on={coop}
        onClick={() => pick('co-op')}
        className={cn(
          'arena arena-coop arena-pick flex h-44 min-w-0 flex-col rounded-lg border-2 text-center',
          coop
            ? 'border-ink bg-kelly text-on-kelly'
            : 'border-ink bg-card text-ink'
        )}
      >
        <span className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-between overflow-hidden pb-2.5 pt-3">
          {/* Concentric riso rings: soft circular counterpart to Versus's sharp slash. */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 160 132"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden
          >
            <circle
              cx="80"
              cy="50"
              r="30"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              opacity={coop ? 0.18 : 0.08}
            />
            <circle
              cx="80"
              cy="50"
              r="49"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="4 5"
              opacity={coop ? 0.22 : 0.1}
            />
            <circle
              cx="80"
              cy="50"
              r="68"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
              opacity={coop ? 0.12 : 0.06}
            />
          </svg>
          <span
            className={cn(
              'arena-dots pointer-events-none absolute inset-0',
              coop ? 'opacity-25' : 'opacity-10'
            )}
            aria-hidden
          />

          {/* Active stamp */}
          {coop && (
            <span
              className="animate-stamp-in absolute right-2 top-2 z-10 grid h-5 w-5 place-items-center rounded-full border-[1.5px] border-ink bg-paper text-ink shadow-[1px_1px_0_var(--shadow-ink)]"
              aria-hidden
            >
              <Check className="h-3 w-3" strokeWidth={3.5} />
            </span>
          )}

          {/* Twin partner tiles united by a golden Handshake club seal */}
          <span className="relative z-10 flex flex-1 items-center justify-center" aria-hidden>
            <span
              className={cn(
                'arena-partner arena-join-l relative rounded-[6px] border-2',
                coop
                  ? 'border-ink bg-paper shadow-[2px_2px_0_var(--shadow-ink)]'
                  : 'border-ink/80 bg-sun/30 shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
              )}
            >
              <span
                className={cn(
                  'absolute left-1.5 top-1.5 h-2 w-2 rounded-[2px]',
                  coop ? 'bg-kelly' : 'bg-ink/35'
                )}
              />
            </span>

            <span
              className={cn(
                'arena-seal relative z-20 -mx-3.5 grid place-items-center rounded-full border-2',
                coop
                  ? 'border-ink bg-sun text-on-sun shadow-[2px_2px_0_var(--shadow-ink)]'
                  : 'border-ink bg-card text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
              )}
            >
              <Handshake className="h-[54%] w-[54%]" strokeWidth={2.4} />
            </span>

            <span
              className={cn(
                'arena-partner arena-join-r relative rounded-[6px] border-2',
                coop
                  ? 'border-ink bg-paper shadow-[2px_2px_0_var(--shadow-ink)]'
                  : 'border-ink/80 bg-kelly/20 shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
              )}
            >
              <span
                className={cn(
                  'absolute right-1.5 top-1.5 h-2 w-2 rounded-[2px]',
                  coop ? 'bg-sun' : 'bg-ink/35'
                )}
              />
            </span>
          </span>

          <span className="relative z-10 font-display text-[1.18rem] font-black leading-none tracking-[-0.015em]">
            Co-op
          </span>
        </span>

        {/* Calm caption strip matching the Ranked bar's height so both cards align to the pixel. */}
        <span
          className={cn(
            'arena-coop-foot flex h-10 w-full shrink-0 items-center justify-center border-t-2 px-2 font-bold leading-none',
            coop
              ? 'border-ink/25 bg-[hsl(var(--on-kelly)/0.08)] text-on-kelly'
              : 'border-ink/20 bg-paper-sunk/70 text-ink-soft'
          )}
        >
          Solve together
        </span>
      </button>
    </div>
  );
}
