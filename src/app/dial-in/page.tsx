'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Eye, Home, Radio, RefreshCw, RotateCcw } from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useSound } from '@/components/sound-provider';
import { Input } from '@/components/ui/input';
import { GamePanel, GameStage } from '@/components/play/game-surface';
import { WavelengthDial } from '@/components/play/wavelength-dial';
import {
  drawWavelengthCard,
  WAVELENGTH_CATEGORIES,
  WAVELENGTH_RULES,
  wavelengthTargetScore,
  type WavelengthCard,
  type WavelengthCategory,
} from '@/lib/play/wavelength';
import { cn, NO_AUTOFILL } from '@/lib/utils';

type LocalPhase = 'setup' | 'curtain' | 'peek' | 'dial' | 'steal' | 'reveal' | 'over';

interface Team {
  name: string;
  score: number;
}

interface SavedState {
  phase: LocalPhase;
  mode: 'teams' | 'coop';
  category: WavelengthCategory;
  targetScore: number;
  teams: Team[];
  activeTeam: number;
  round: number;
  card: WavelengthCard | null;
  usedIds: string[];
  target: number;
  guess: number;
  stealCall: 'left' | 'right' | null;
  redrew: boolean;
}

const SESSION_KEY = 'wm:dial-in-party:v1';

const DEFAULT_TEAMS: Team[] = [
  { name: 'Team Cobalt', score: 0 },
  { name: 'Team Pink', score: 0 },
];

export default function DialInPartyPage() {
  const router = useRouter();
  const { playSound, triggerHaptic } = useSound();

  const [state, setState] = useState<SavedState>({
    phase: 'setup',
    mode: 'teams',
    category: 'All mixed',
    targetScore: 10,
    teams: DEFAULT_TEAMS,
    activeTeam: 0,
    round: 1,
    card: null,
    usedIds: [],
    target: 50,
    guess: 50,
    stealCall: null,
    redrew: false,
  });

  // Restore saved session on mount so accidental refreshes never lose a party night.
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedState;
        if (parsed && Array.isArray(parsed.teams) && parsed.teams.length > 0) setState(parsed);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      if (state.phase === 'setup') window.sessionStorage.removeItem(SESSION_KEY);
      else window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);

  const dock = useMemo(
    () => ({
      title: 'Dial In · Pass & Play',
      helpId: 'wavelength' as const,
      rules: WAVELENGTH_RULES,
      leaveLabel: 'Back to Arcade',
      onLeave: () => router.push('/games?tab=party'),
    }),
    [router],
  );
  useGameDock(dock);

  const drawNext = (cat: WavelengthCategory, usedIds: string[]) =>
    drawWavelengthCard(cat, usedIds, (m) => Math.floor(Math.random() * m));

  const startGame = () => {
    const drawn = drawNext(state.category, []);
    const target = 10 + Math.floor(Math.random() * 81);
    playSound('ready');
    setState((s) => ({
      ...s,
      phase: 'curtain',
      round: 1,
      activeTeam: 0,
      teams: s.mode === 'coop' ? [{ name: 'Our Table', score: 0 }] : s.teams.map((t) => ({ ...t, score: 0 })),
      card: drawn.card,
      usedIds: drawn.usedCardIds,
      target,
      guess: 50,
      stealCall: null,
      redrew: false,
    }));
  };

  const revealTurn = (stealCall: 'left' | 'right' | null) => {
    const res = wavelengthTargetScore(state.guess, state.target);
    const stealHit =
      stealCall !== null &&
      res.points < 4 &&
      ((stealCall === 'left' && state.target < state.guess) ||
        (stealCall === 'right' && state.target > state.guess));

    if (res.points >= 3) {
      playSound('success_green');
      triggerHaptic('success');
    } else {
      playSound('pop_tap');
    }

    const nextTeams = state.teams.map((t, idx) => {
      if (idx === state.activeTeam) return { ...t, score: t.score + res.points };
      if (stealHit && state.mode === 'teams' && idx === (state.activeTeam + 1) % state.teams.length) {
        return { ...t, score: t.score + 1 };
      }
      return t;
    });

    setState((s) => ({
      ...s,
      teams: nextTeams,
      stealCall,
      phase: 'reveal',
    }));
  };

  const nextRound = () => {
    if (state.mode === 'teams' && state.teams.some((t) => t.score >= state.targetScore)) {
      setState((s) => ({ ...s, phase: 'over' }));
      return;
    }
    if (state.mode === 'coop' && state.round >= 7) {
      setState((s) => ({ ...s, phase: 'over' }));
      return;
    }
    const drawn = drawNext(state.category, state.usedIds);
    const target = 10 + Math.floor(Math.random() * 81);
    playSound('click_pallo');
    setState((s) => ({
      ...s,
      phase: 'curtain',
      round: s.round + 1,
      activeTeam: s.mode === 'teams' ? (s.activeTeam + 1) % s.teams.length : 0,
      card: drawn.card,
      usedIds: drawn.usedCardIds,
      target,
      guess: 50,
      stealCall: null,
      redrew: false,
    }));
  };

  const team = state.teams[state.activeTeam] ?? state.teams[0];
  const rivalIdx = state.mode === 'teams' ? (state.activeTeam + 1) % state.teams.length : -1;
  const revealRes = wavelengthTargetScore(state.guess, state.target);
  const stealHit =
    state.stealCall !== null &&
    revealRes.points < 4 &&
    ((state.stealCall === 'left' && state.target < state.guess) ||
      (state.stealCall === 'right' && state.target > state.guess));

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Dial In"
        onBack={() => router.push('/games?tab=party')}
        mode={{ icon: Radio, label: 'Pass & Play', detail: state.mode === 'coop' ? `Round ${state.round}/7` : `First to ${state.targetScore}` }}
      />

      {state.phase === 'setup' && (
        <section className="mx-auto mt-5 w-full max-w-md space-y-4 pb-10">
          <GameStage accent="sun" className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'teams', label: 'Teams (Steal!)' },
                  { id: 'coop', label: 'Co-op (7 Rds)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setState((s) => ({ ...s, mode: m.id }));
                  }}
                  className={cn(
                    'h-10 rounded-xl border-2 border-ink text-xs font-black',
                    state.mode === m.id ? 'bg-sun text-on-sun' : 'bg-card',
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {state.mode === 'teams' && (
              <div className="space-y-2">
                {state.teams.map((t, idx) => (
                  <Input
                    key={idx}
                    value={t.name}
                    onChange={(e) =>
                      setState((s) => ({
                        ...s,
                        teams: s.teams.map((x, i) => (i === idx ? { ...x, name: e.target.value.slice(0, 20) } : x)),
                      }))
                    }
                    {...NO_AUTOFILL}
                    className="h-10 bg-card font-bold"
                  />
                ))}
                <div className="flex gap-2">
                  {[10, 15].map((goal) => (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => setState((s) => ({ ...s, targetScore: goal }))}
                      className={cn('h-8 flex-1 rounded-lg border-[1.5px] border-ink text-xs font-black', state.targetScore === goal ? 'bg-ink text-on-ink' : 'bg-card')}
                    >
                      Play to {goal} pts
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-extrabold text-ink-soft">Category</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {WAVELENGTH_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setState((s) => ({ ...s, category: cat }));
                    }}
                    className={cn('rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-extrabold', state.category === cat ? 'bg-sun text-on-sun' : 'bg-card')}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <button type="button" onClick={startGame} className="btn-press h-13 w-full bg-sun text-base text-on-sun [--press:4px]">
              Start Pass &amp; Play
            </button>
          </GameStage>
        </section>
      )}

      {state.phase === 'curtain' && state.card && (
        <section className="mx-auto mt-6 w-full max-w-md space-y-4">
          <div className="sheet board-paper game-stage space-y-4 p-6 text-center">
            <span className="game-pill mx-auto bg-sun text-on-sun">{team.name} · Round {state.round}</span>
            <h2 className="font-display text-3xl font-black">Pass to the Psychic!</h2>
            <p className="text-sm text-ink-soft">
              Everyone else look away before tapping Peek.
            </p>
            <button
              type="button"
              onClick={() => setState((s) => ({ ...s, phase: 'peek' }))}
              className="btn-press h-13 w-full bg-ink text-base text-on-ink [--press:4px]"
            >
              <Eye className="h-5 w-5" /> Tap to peek at target
            </button>
          </div>
        </section>
      )}

      {state.phase === 'peek' && state.card && (
        <section className="mx-auto mt-3 w-full max-w-lg space-y-3">
          <GameStage accent="sun" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="game-pill bg-sun text-on-sun">Psychic Eyes Only</span>
              {!state.redrew && (
                <button
                  type="button"
                  onClick={() => {
                    const drawn = drawNext(state.category, state.usedIds);
                    setState((s) => ({ ...s, card: drawn.card, usedIds: drawn.usedCardIds, redrew: true }));
                  }}
                  className="game-pill"
                >
                  <RefreshCw className="h-3 w-3" /> Redraw
                </button>
              )}
            </div>
            <WavelengthDial leftLabel={state.card.left} rightLabel={state.card.right} value={state.target} target={state.target} showTarget />
            <p className="text-center text-xs font-bold text-ink-soft">
              Say your clue out loud, then close the shutter and hand the screen to {team.name}.
            </p>
            <button
              type="button"
              onClick={() => setState((s) => ({ ...s, phase: 'dial' }))}
              className="btn-press h-12 w-full bg-ink text-on-ink [--press:4px]"
            >
              Close shutter &amp; hand to team
            </button>
          </GameStage>
        </section>
      )}

      {state.phase === 'dial' && state.card && (
        <section className="mx-auto mt-3 w-full max-w-lg space-y-3">
          <GameStage accent="cobalt" className="space-y-4">
            <span className="game-pill bg-cobalt text-on-cobalt">{team.name} — Drag the needle!</span>
            <WavelengthDial
              leftLabel={state.card.left}
              rightLabel={state.card.right}
              value={state.guess}
              onChange={(v) => setState((s) => ({ ...s, guess: v }))}
              interactive
            />
            <button
              type="button"
              onClick={() => {
                playSound('ready');
                if (state.mode === 'teams') setState((s) => ({ ...s, phase: 'steal' }));
                else revealTurn(null);
              }}
              className="btn-press h-12 w-full bg-sun text-base text-on-sun [--press:4px]"
            >
              Lock in {state.guess}
            </button>
          </GameStage>
        </section>
      )}

      {state.phase === 'steal' && state.card && (
        <section className="mx-auto mt-3 w-full max-w-lg space-y-3">
          <GameStage accent="pink" className="space-y-4 text-center">
            <span className="game-pill mx-auto bg-pink text-on-pink">
              {state.teams[rivalIdx]?.name ?? 'Rival'} Steal Call!
            </span>
            <p className="font-display text-xl font-black">
              Is the real target Left or Right of {state.guess}?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => revealTurn('left')} className="btn-press h-14 bg-cobalt text-base text-on-cobalt [--press:4px]">
                <ArrowLeft className="h-5 w-5" /> Left
              </button>
              <button type="button" onClick={() => revealTurn('right')} className="btn-press h-14 bg-pink text-base text-on-pink [--press:4px]">
                Right <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </GameStage>
        </section>
      )}

      {state.phase === 'reveal' && state.card && (
        <section className="mx-auto mt-3 w-full max-w-lg space-y-3 pb-8">
          <GameStage accent="kelly" className="space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className={cn('stamp px-3 py-0.5 text-base', revealRes.points > 0 ? 'bg-kelly text-on-kelly' : 'bg-tomato text-on-tomato')}>
                {team.name}: +{revealRes.points}
              </span>
              {state.stealCall && (
                <span className={cn('game-pill', stealHit ? 'bg-kelly text-on-kelly' : 'bg-paper-sunk text-ink-soft')}>
                  Steal ({state.stealCall}): {stealHit ? '+1!' : 'Nope'}
                </span>
              )}
            </div>

            <WavelengthDial
              leftLabel={state.card.left}
              rightLabel={state.card.right}
              value={state.guess}
              target={state.target}
              showTarget
              showNeedle
              pins={[{ uid: 'team', label: team.name, value: state.guess, points: revealRes.points, isMe: true }]}
            />

            <div className={cn('grid gap-2', state.teams.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
              {state.teams.map((t, i) => (
                <GamePanel key={i} className="bg-paper p-2.5 text-center">
                  <p className="truncate text-xs font-extrabold text-ink-soft">{t.name}</p>
                  <p className="numeral text-2xl font-black">{t.score}</p>
                </GamePanel>
              ))}
            </div>

            <button type="button" onClick={nextRound} className="btn-press h-12 w-full bg-sun text-base text-on-sun [--press:4px]">
              Next round <ArrowRight className="h-4 w-4" />
            </button>
          </GameStage>
        </section>
      )}

      {state.phase === 'over' && (
        <section className="mx-auto mt-6 w-full max-w-md space-y-4">
          <GameStage accent="sun" className="space-y-4 text-center">
            <span className="stamp text-2xl text-sun">
              {state.mode === 'coop' ? 'Session complete!' : `${[...state.teams].sort((a, b) => b.score - a.score)[0].name} wins!`}
            </span>
            <div className="space-y-2">
              {[...state.teams].sort((a, b) => b.score - a.score).map((t, i) => (
                <GamePanel key={i} className="flex items-center justify-between bg-paper px-4 py-2.5 font-display text-lg font-black">
                  <span>{t.name}</span>
                  <span className="numeral">{t.score} pts</span>
                </GamePanel>
              ))}
            </div>
            <button type="button" onClick={startGame} className="btn-press h-12 w-full bg-sun text-on-sun [--press:4px]">
              <RotateCcw className="h-4 w-4" /> Play again
            </button>
            <button
              type="button"
              onClick={() => {
                playSound('click_pallo');
                setState((s) => ({
                  ...s,
                  phase: 'setup',
                  teams: s.teams.length < 2 ? DEFAULT_TEAMS : s.teams.map((t) => ({ ...t, score: 0 })),
                }));
              }}
              className="btn-press h-11 w-full bg-card [--press:3px]"
            >
              Change setup
            </button>
            <button type="button" onClick={() => router.push('/games?tab=party')} className="btn-press h-11 w-full bg-card [--press:3px]">
              <Home className="h-4 w-4" /> Back to Arcade
            </button>
          </GameStage>
        </section>
      )}
    </div>
  );
}
