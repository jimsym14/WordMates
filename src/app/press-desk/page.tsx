'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Flag, Home, KeyRound, RotateCcw, Send, ShieldAlert } from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useSound } from '@/components/sound-provider';
import { Input } from '@/components/ui/input';
import { GamePanel, GameStage } from '@/components/play/game-surface';
import { SpymasterBoard } from '@/components/play/spymaster-board';
import {
  dealSpyBoard,
  SPY_CATEGORIES,
  SPY_CLUE_MAX,
  SPY_COOP_TURNS,
  SPYMASTER_RULES,
  type SpyCardServer,
  type SpyCategory,
  type SpyFormat,
  type SpyTeam,
} from '@/lib/play/spymaster';
import { cn, NO_AUTOFILL } from '@/lib/utils';

type LocalPhase = 'setup' | 'live' | 'over';

interface SavedSpyState {
  phase: LocalPhase;
  format: SpyFormat;
  category: SpyCategory;
  cards: SpyCardServer[];
  usedWords: string[];
  activeTeam: SpyTeam;
  remaining: { cobalt: number; pink: number };
  coopTurnsLeft: number;
  clueText: string;
  clueCount: number;
  winner: SpyTeam | 'coop' | null;
  endReason: 'cleared' | 'retraction' | 'opponent_cleared' | 'out_of_turns' | null;
}

const SESSION_KEY = 'wm:press-desk-party:v1';

export default function PressDeskPartyPage() {
  const router = useRouter();
  const { playSound, triggerHaptic } = useSound();

  const [state, setState] = useState<SavedSpyState>({
    phase: 'setup',
    format: 'teams',
    category: 'All mixed',
    cards: [],
    usedWords: [],
    activeTeam: 'cobalt',
    remaining: { cobalt: 0, pink: 0 },
    coopTurnsLeft: SPY_COOP_TURNS,
    clueText: '',
    clueCount: 2,
    winner: null,
    endReason: null,
  });

  const [keycardOpen, setKeycardOpen] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [clueDraft, setClueDraft] = useState('');

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedSpyState;
        if (parsed && Array.isArray(parsed.cards)) setState(parsed);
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
      title: 'Press Desk · Pass & Play',
      helpId: 'spymaster' as const,
      rules: SPYMASTER_RULES,
      leaveLabel: 'Back to Arcade',
      onLeave: () => router.push('/games?tab=party'),
    }),
    [router],
  );
  useGameDock(dock);

  const dealNew = (format = state.format, category = state.category, used = state.usedWords) => {
    const dealt = dealSpyBoard(format, category, used, (m) => Math.floor(Math.random() * m));
    playSound('ready');
    setSelectedIdx(null);
    setKeycardOpen(false);
    setClueDraft('');
    setState({
      phase: 'live',
      format,
      category,
      cards: dealt.cards,
      usedWords: dealt.usedWords.slice(-400),
      activeTeam: dealt.startingTeam,
      remaining: dealt.remaining,
      coopTurnsLeft: SPY_COOP_TURNS,
      clueText: '',
      clueCount: 2,
      winner: null,
      endReason: null,
    });
  };

  const revealCard = (idx: number) => {
    const card = state.cards[idx];
    if (!card || card.revealed || state.phase !== 'live') return;
    const cards = state.cards.map((c, i) => (i === idx ? { ...c, revealed: true, revealedBy: state.activeTeam } : c));
    const remaining = {
      cobalt: cards.filter((c) => c.role === 'cobalt' && !c.revealed).length,
      pink: cards.filter((c) => c.role === 'pink' && !c.revealed).length,
    };
    const otherTeam: SpyTeam = state.activeTeam === 'cobalt' ? 'pink' : 'cobalt';
    setSelectedIdx(null);

    if (card.role === 'retraction') {
      playSound('cancel');
      triggerHaptic('heavy');
      setState((s) => ({
        ...s,
        cards,
        remaining,
        phase: 'over',
        winner: s.format === 'coop' ? null : otherTeam,
        endReason: 'retraction',
      }));
      return;
    }

    if (card.role === state.activeTeam) {
      playSound('success_green');
      triggerHaptic('success');
      if (remaining[state.activeTeam] === 0) {
        setState((s) => ({
          ...s,
          cards,
          remaining,
          phase: 'over',
          winner: s.format === 'coop' ? 'coop' : s.activeTeam,
          endReason: 'cleared',
        }));
      } else {
        setState((s) => ({ ...s, cards, remaining }));
      }
      return;
    }

    playSound('pop_tap');
    if (card.role === otherTeam && remaining[otherTeam] === 0) {
      setState((s) => ({
        ...s,
        cards,
        remaining,
        phase: 'over',
        winner: otherTeam,
        endReason: 'opponent_cleared',
      }));
      return;
    }

    // Missed lead ends turn automatically
    endTurnWith(cards, remaining);
  };

  const endTurnWith = (cards = state.cards, remaining = state.remaining) => {
    setSelectedIdx(null);
    if (state.format === 'coop') {
      const nextTurns = Math.max(0, state.coopTurnsLeft - 1);
      if (nextTurns <= 0) {
        setState((s) => ({
          ...s,
          cards,
          remaining,
          coopTurnsLeft: 0,
          phase: 'over',
          winner: null,
          endReason: 'out_of_turns',
        }));
        return;
      }
      setState((s) => ({ ...s, cards, remaining, coopTurnsLeft: nextTurns, clueText: '' }));
      return;
    }
    setState((s) => ({
      ...s,
      cards,
      remaining,
      activeTeam: s.activeTeam === 'cobalt' ? 'pink' : 'cobalt',
      clueText: '',
    }));
  };

  const publicCards = useMemo(
    () =>
      state.cards.map((c) => ({
        word: c.word,
        role: c.revealed || state.phase === 'over' ? c.role : null,
        revealed: c.revealed,
        revealedBy: c.revealedBy ?? null,
      })),
    [state.cards, state.phase],
  );

  const selectedCard = selectedIdx !== null ? state.cards[selectedIdx] : null;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col px-3 pb-safe sm:px-4">
      <GameBanner
        className="px-0"
        title="Press Desk"
        onBack={() => router.push('/games?tab=party')}
        mode={{
          icon: KeyRound,
          label: 'Pass & Play',
          detail: state.phase === 'setup' ? 'Setup' : state.format === 'coop' ? `${state.coopTurnsLeft} turns` : `${state.activeTeam === 'cobalt' ? 'Cobalt' : 'Pink'} turn`,
        }}
      />

      {state.phase === 'setup' && (
        <section className="mx-auto mt-5 w-full max-w-md space-y-4 pb-10">
          <GameStage accent="kelly" className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'teams', label: 'Teams (Cobalt/Pink)' },
                  { id: 'coop', label: 'Co-op (7 turns)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setState((s) => ({ ...s, format: m.id }));
                  }}
                  className={cn('h-10 rounded-xl border-2 border-ink text-xs font-black', state.format === m.id ? 'bg-kelly text-on-kelly' : 'bg-card')}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div>
              <p className="text-xs font-extrabold text-ink-soft">Word deck</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {SPY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setState((s) => ({ ...s, category: cat }));
                    }}
                    className={cn('rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-extrabold', state.category === cat ? 'bg-ink text-on-ink' : 'bg-card')}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => dealNew(state.format, state.category, [])}
              className="btn-press h-13 w-full bg-kelly text-base text-on-kelly [--press:4px]"
            >
              Deal Press Desk board
            </button>
          </GameStage>
        </section>
      )}

      {(state.phase === 'live' || state.phase === 'over') && (
        <div className="mt-2.5 space-y-3 pb-8">
          <GameStage accent={state.phase === 'over' ? 'kelly' : state.activeTeam === 'cobalt' ? 'cobalt' : 'pink'} className="space-y-3">
            {/* Scoreboard & Chiefs Peek */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={cn('game-pill bg-cobalt text-on-cobalt', state.activeTeam === 'cobalt' && state.phase === 'live' && 'ring-2 ring-ink')}>
                  Cobalt: {state.remaining.cobalt}
                </span>
                {state.format === 'coop' ? (
                  <span className="game-pill bg-sun text-on-sun">{state.coopTurnsLeft} turns left</span>
                ) : (
                  <span className={cn('game-pill bg-pink text-on-pink', state.activeTeam === 'pink' && state.phase === 'live' && 'ring-2 ring-ink')}>
                    Pink: {state.remaining.pink}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {state.phase === 'live' && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setKeycardOpen(true);
                    }}
                    className="btn-press h-8 bg-ink px-2.5 text-[0.7rem] text-on-ink [--press:2px]"
                  >
                    <Eye className="h-3.5 w-3.5" /> Chiefs Peek
                  </button>
                )}
                {state.phase === 'live' && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      endTurnWith();
                    }}
                    className="btn-press h-8 bg-card px-2.5 text-[0.7rem] [--press:2px]"
                  >
                    <Flag className="h-3.5 w-3.5" /> End turn
                  </button>
                )}
              </div>
            </div>

            {/* Optional stamped clue banner OR Game Over */}
            {state.phase === 'over' ? (
              <div className="game-panel flex flex-col items-center justify-between gap-2 bg-paper p-3.5 text-center sm:flex-row sm:text-left">
                <div>
                  <span className={cn('stamp px-2.5 py-0.5 text-sm', state.winner ? 'bg-kelly text-on-kelly' : 'bg-tomato text-on-tomato')}>
                    {state.winner === 'coop'
                      ? 'Desk cleared!'
                      : state.winner === 'cobalt'
                        ? 'Cobalt wins!'
                        : state.winner === 'pink'
                          ? 'Pink wins!'
                          : state.endReason === 'retraction'
                            ? 'Retraction hit!'
                            : 'Out of turns'}
                  </span>
                  <p className="mt-1 text-xs font-bold text-ink-soft">All hidden roles revealed.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => dealNew()} className="btn-press h-9 bg-kelly px-3.5 text-xs text-on-kelly [--press:3px]">
                    <RotateCcw className="h-3.5 w-3.5" /> Deal new board
                  </button>
                  <button
                    type="button"
                    onClick={() => setState((s) => ({ ...s, phase: 'setup' }))}
                    className="btn-press h-9 bg-card px-3 text-xs [--press:2px]"
                  >
                    Change setup
                  </button>
                  <button type="button" onClick={() => router.push('/games?tab=party')} className="btn-press h-9 bg-card px-3 text-xs [--press:2px]">
                    <Home className="h-3.5 w-3.5" /> Arcade
                  </button>
                </div>
              </div>
            ) : state.clueText ? (
              <div className="game-panel flex items-center justify-between gap-2 bg-sun/20 px-3 py-2">
                <span className="font-display text-base font-black uppercase tracking-wide">
                  {state.activeTeam === 'cobalt' ? 'Cobalt' : 'Pink'} clue: {state.clueText}
                </span>
                <button
                  type="button"
                  onClick={() => setState((s) => ({ ...s, clueText: '' }))}
                  className="text-[0.68rem] font-extrabold text-ink-soft underline"
                >
                  Clear
                </button>
              </div>
            ) : (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!clueDraft.trim()) return;
                  setState((s) => ({ ...s, clueText: clueDraft.trim().toUpperCase() }));
                  setClueDraft('');
                }}
              >
                <Input
                  value={clueDraft}
                  onChange={(e) => setClueDraft(e.target.value.slice(0, SPY_CLUE_MAX + 4))}
                  placeholder="Optional: stamp Chief’s clue (e.g. OCEAN · 3)"
                  {...NO_AUTOFILL}
                  className="h-9 flex-1 bg-card text-xs font-bold uppercase"
                />
                <button type="submit" disabled={!clueDraft.trim()} className="btn-press h-9 shrink-0 bg-card px-3 text-xs [--press:2px]">
                  <Send className="h-3.5 w-3.5" /> Stamp
                </button>
              </form>
            )}

            {/* Public 5x5 Board */}
            <SpymasterBoard
              cards={publicCards}
              isChiefView={state.phase === 'over'}
              canSelect={state.phase === 'live'}
              selectedIndex={selectedIdx}
              onSelect={(idx) => {
                playSound('click_pallo');
                setSelectedIdx((cur) => (cur === idx ? null : idx));
              }}
            />

            {/* Two-tap Reveal Confirmation */}
            {state.phase === 'live' && (
              <div className="game-panel flex items-center justify-between gap-2 bg-paper px-3 py-2">
                {selectedCard && !selectedCard.revealed ? (
                  <>
                    <span className="text-xs font-extrabold">
                      Tap again to reveal <span className="font-display font-black uppercase">{selectedCard.word}</span>?
                    </span>
                    <button
                      type="button"
                      onClick={() => revealCard(selectedIdx!)}
                      className={cn(
                        'btn-press h-8 px-3 text-xs [--press:2px]',
                        state.activeTeam === 'cobalt' ? 'bg-cobalt text-on-cobalt' : 'bg-pink text-on-pink',
                      )}
                    >
                      Reveal {selectedCard.word}
                    </button>
                  </>
                ) : (
                  <p className="text-xs font-bold text-ink-soft">
                    Two-tap reveal protection is ON — tap a card, then confirm.
                  </p>
                )}
              </div>
            )}
          </GameStage>
        </div>
      )}

      {/* Privacy Curtain Keycard Modal for Desk Chiefs */}
      {keycardOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/85 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Chiefs Only Keycard"
        >
          <GamePanel className="w-full max-w-2xl space-y-3 bg-paper p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="game-pill bg-sun text-on-sun">
                <ShieldAlert className="h-3.5 w-3.5" /> Chiefs Only Keycard
              </span>
              <button
                type="button"
                onClick={() => setKeycardOpen(false)}
                className="btn-press h-9 bg-ink px-3.5 text-xs text-on-ink [--press:2px]"
              >
                <EyeOff className="h-3.5 w-3.5" /> Hide keycard
              </button>
            </div>
            <SpymasterBoard cards={state.cards} isChiefView />
            <p className="text-center text-xs font-bold text-ink-soft">
              C = Cobalt · P = Pink · · = Neutral · ✕ = Retraction (instant loss). Hide before handing back!
            </p>
          </GamePanel>
        </div>
      )}
    </div>
  );
}
