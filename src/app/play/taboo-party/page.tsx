'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Ban,
  Check,
  Crown,
  Flame,
  Home,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Smartphone,
  Trophy,
} from 'lucide-react';

import { InlineDock, useGameDock } from '@/components/dock/corner-dock';
import { useFx } from '@/components/fx/fx-provider';
import { useSound } from '@/components/sound-provider';
import { LeaveMatchDialog } from '@/components/play/leave-match-dialog';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import {
  drawTabooCard,
  TABOO_CATEGORIES,
  TABOO_RULES,
  type TabooCard,
  type TabooCategory,
} from '@/lib/play/taboo';
import { cn } from '@/lib/utils';

type PartyPhase = 'setup' | 'handoff' | 'live' | 'summary' | 'over';
type SkipRule = '3' | 'unlimited' | 'penalty';
type Outcome = 'got' | 'buzzed' | 'skipped';

interface PartyTeam {
  id: string;
  name: string;
  score: number;
  tone: 'cobalt' | 'pink' | 'sun' | 'kelly';
}

interface SummaryEntry {
  card: TabooCard;
  outcome: Outcome;
  offendingWord?: string | null;
}

interface PartySnapshot {
  phase: PartyPhase;
  teams: PartyTeam[];
  category: TabooCategory;
  turnSeconds: number;
  roundsPerTeam: number;
  skipRule: SkipRule;
  round: number;
  turnIndex: number;
  totalTurns: number;
  overtime: boolean;
  overtimeQueue: number[];
  usedCardIds: string[];
  currentCard: TabooCard | null;
  skipsUsed: number;
  streak: number;
  summary: SummaryEntry[];
  remainingMs: number;
}

const STORAGE_KEY = 'wm:taboo-party-v1';

const TEAM_DEFAULTS: PartyTeam[] = [
  { id: 't1', name: 'Team Cobalt', score: 0, tone: 'cobalt' },
  { id: 't2', name: 'Team Pink', score: 0, tone: 'pink' },
  { id: 't3', name: 'Team Sun', score: 0, tone: 'sun' },
  { id: 't4', name: 'Team Kelly', score: 0, tone: 'kelly' },
];

const TONE_BG: Record<PartyTeam['tone'], string> = {
  cobalt: 'bg-cobalt text-on-cobalt',
  pink: 'bg-pink text-on-pink',
  sun: 'bg-sun text-on-sun',
  kelly: 'bg-kelly text-on-kelly',
};

const TONE_TEXT: Record<PartyTeam['tone'], string> = {
  cobalt: 'text-cobalt',
  pink: 'text-pink',
  sun: 'text-[hsl(var(--sun-text))]',
  kelly: 'text-kelly',
};

function deltaForOutcome(outcome: Outcome, skipRule: SkipRule): number {
  if (outcome === 'got') return 1;
  if (outcome === 'buzzed') return -1;
  return skipRule === 'penalty' ? -1 : 0;
}

function fmtClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function TabooPartyPage() {
  useScrollLock(true);
  const router = useRouter();
  const fx = useFx();
  const { playSound, playCue, triggerHaptic } = useSound();

  const [phase, setPhase] = useState<PartyPhase>('setup');
  const [teams, setTeams] = useState<PartyTeam[]>(() => TEAM_DEFAULTS.slice(0, 2));
  const [category, setCategory] = useState<TabooCategory>('All mixed');
  const [turnSeconds, setTurnSeconds] = useState(60);
  const [roundsPerTeam, setRoundsPerTeam] = useState(2);
  const [skipRule, setSkipRule] = useState<SkipRule>('3');

  const [round, setRound] = useState(1);
  const [turnIndex, setTurnIndex] = useState(0);
  const [totalTurns, setTotalTurns] = useState(4);
  const [overtime, setOvertime] = useState(false);
  const [overtimeQueue, setOvertimeQueue] = useState<number[]>([]);
  const [usedCardIds, setUsedCardIds] = useState<string[]>([]);
  const [currentCard, setCurrentCard] = useState<TabooCard | null>(null);
  const [skipsUsed, setSkipsUsed] = useState(0);
  const [streak, setStreak] = useState(0);
  const [summary, setSummary] = useState<SummaryEntry[]>([]);
  const [remainingMs, setRemainingMs] = useState(60_000);
  const [paused, setPaused] = useState(false);
  const [shakeTick, setShakeTick] = useState(0);
  const [stamp, setStamp] = useState<{ id: number; text: string; tone: 'kelly' | 'tomato' | 'sun' } | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const deadlineRef = useRef<number | null>(null);
  const pausedRemainingRef = useRef<number>(60_000);
  const lastWarnRef = useRef(0);
  const fxFiredRef = useRef(false);

  // Restore saved session state once on mount.
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw) as Partial<PartySnapshot>;
        if (s.phase && s.phase !== 'setup' && Array.isArray(s.teams) && s.teams.length >= 2) {
          setPhase(s.phase);
          setTeams(s.teams);
          if (s.category) setCategory(s.category);
          if (typeof s.turnSeconds === 'number') setTurnSeconds(s.turnSeconds);
          if (typeof s.roundsPerTeam === 'number') setRoundsPerTeam(s.roundsPerTeam);
          if (s.skipRule) setSkipRule(s.skipRule);
          if (typeof s.round === 'number') setRound(s.round);
          if (typeof s.turnIndex === 'number') setTurnIndex(s.turnIndex);
          if (typeof s.totalTurns === 'number') setTotalTurns(s.totalTurns);
          setOvertime(Boolean(s.overtime));
          if (Array.isArray(s.overtimeQueue)) setOvertimeQueue(s.overtimeQueue);
          if (Array.isArray(s.usedCardIds)) setUsedCardIds(s.usedCardIds);
          if (s.currentCard) setCurrentCard(s.currentCard);
          if (typeof s.skipsUsed === 'number') setSkipsUsed(s.skipsUsed);
          if (typeof s.streak === 'number') setStreak(s.streak);
          if (Array.isArray(s.summary)) setSummary(s.summary);
          const rem = typeof s.remainingMs === 'number' && s.remainingMs > 0 ? s.remainingMs : (s.turnSeconds ?? 60) * 1000;
          setRemainingMs(rem);
          pausedRemainingRef.current = rem;
          if (s.phase === 'live') {
            setPaused(true);
            deadlineRef.current = null;
          }
        }
      }
    } catch {
      /* storage unavailable */
    }
    setHydrated(true);
  }, []);

  // Save snapshot whenever state changes.
  useEffect(() => {
    if (!hydrated) return;
    try {
      if (phase === 'setup') {
        window.sessionStorage.removeItem(STORAGE_KEY);
        return;
      }
      const snap: PartySnapshot = {
        phase,
        teams,
        category,
        turnSeconds,
        roundsPerTeam,
        skipRule,
        round,
        turnIndex,
        totalTurns,
        overtime,
        overtimeQueue,
        usedCardIds,
        currentCard,
        skipsUsed,
        streak,
        summary,
        remainingMs: paused ? pausedRemainingRef.current : remainingMs,
      };
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
    } catch {
      /* storage blocked */
    }
  }, [hydrated, phase, teams, category, turnSeconds, roundsPerTeam, skipRule, round, turnIndex, totalTurns, overtime, overtimeQueue, usedCardIds, currentCard, skipsUsed, streak, summary, remainingMs, paused]);

  const activeTeamIdx = overtime && overtimeQueue.length > 0
    ? overtimeQueue[turnIndex % overtimeQueue.length] ?? 0
    : turnIndex % teams.length;
  const activeTeam = teams[activeTeamIdx] ?? teams[0];

  const showStamp = useCallback((text: string, tone: 'kelly' | 'tomato' | 'sun') => {
    const id = Date.now() + Math.random();
    setStamp({ id, text, tone });
    window.setTimeout(() => setStamp((cur) => (cur?.id === id ? null : cur)), 900);
  }, []);

  const endLiveTurn = useCallback(() => {
    deadlineRef.current = null;
    setPaused(false);
    setCurrentCard(null);
    playSound('notif_slow');
    triggerHaptic('medium');
    setPhase('summary');
  }, [playSound, triggerHaptic]);

  // Countdown tick during live turn.
  useEffect(() => {
    if (phase !== 'live' || paused) return;
    if (deadlineRef.current == null) {
      deadlineRef.current = Date.now() + pausedRemainingRef.current;
    }
    const id = window.setInterval(() => {
      if (deadlineRef.current == null) return;
      const ms = Math.max(0, deadlineRef.current - Date.now());
      setRemainingMs(ms);
      pausedRemainingRef.current = ms;
      const s = Math.ceil(ms / 1000);
      if (s <= 10 && s > 0 && s !== lastWarnRef.current) {
        lastWarnRef.current = s;
        playCue({ kind: 'clockWarn' });
      }
      if (ms <= 0) {
        endLiveTurn();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, paused, endLiveTurn, playCue]);

  // Auto-pause on tab hide / window blur during live turn (covers secret card!).
  useEffect(() => {
    if (phase !== 'live') {
      setPaused(false);
      return;
    }
    const pauseNow = () => {
      if (deadlineRef.current != null) {
        const ms = Math.max(0, deadlineRef.current - Date.now());
        pausedRemainingRef.current = ms;
        setRemainingMs(ms);
        deadlineRef.current = null;
      }
      setPaused(true);
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') pauseNow();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', pauseNow);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', pauseNow);
    };
  }, [phase]);

  const resumeTurn = () => {
    deadlineRef.current = Date.now() + pausedRemainingRef.current;
    setPaused(false);
  };

  // Match over FX.
  useEffect(() => {
    if (phase !== 'over' || fxFiredRef.current) return;
    fxFiredRef.current = true;
    const ranked = [...teams].sort((a, b) => b.score - a.score);
    const champ = ranked[0];
    void fx.fire({
      kind: 'game',
      outcome: 'win',
      mode: 'pvp',
      title: champ ? `${champ.name} wins!` : 'Game over!',
      detail: champ ? `${champ.score} points` : undefined,
    });
  }, [phase, teams, fx]);

  const startMatch = () => {
    playSound('ready');
    fxFiredRef.current = false;
    setTeams((prev) => prev.map((t) => ({ ...t, score: 0 })));
    setRound(1);
    setTurnIndex(0);
    setTotalTurns(teams.length * roundsPerTeam);
    setOvertime(false);
    setOvertimeQueue([]);
    setUsedCardIds([]);
    setCurrentCard(null);
    setSummary([]);
    setStreak(0);
    setSkipsUsed(0);
    setPhase('handoff');
  };

  const revealAndStart = () => {
    playSound('paper_open');
    triggerHaptic('light');
    const drawn = drawTabooCard(category, usedCardIds);
    setUsedCardIds(drawn.usedCardIds);
    setCurrentCard(drawn.card);
    setSkipsUsed(0);
    setStreak(0);
    setSummary([]);
    const ms = turnSeconds * 1000;
    pausedRemainingRef.current = ms;
    setRemainingMs(ms);
    lastWarnRef.current = 0;
    deadlineRef.current = Date.now() + ms;
    setPaused(false);
    setPhase('live');
  };

  const recordOutcome = useCallback(
    (outcome: Outcome, offendingWord?: string | null) => {
      if (!currentCard || phase !== 'live') return;
      if (outcome === 'skipped' && skipRule === '3' && skipsUsed >= 3) {
        playSound('cancel');
        showStamp('No skips left!', 'sun');
        return;
      }

      const delta = deltaForOutcome(outcome, skipRule);
      const nextTeams = teams.map((t, i) =>
        i === activeTeamIdx ? { ...t, score: Math.max(0, t.score + delta) } : t
      );
      setTeams(nextTeams);
      setSummary((prev) => [...prev, { card: currentCard, outcome, offendingWord: offendingWord ?? null }]);

      if (outcome === 'got') {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        playSound('success_green');
        triggerHaptic('success');
        showStamp(nextStreak >= 3 ? `GOT IT +1 · ${nextStreak}🔥` : 'GOT IT +1', 'kelly');
      } else if (outcome === 'buzzed') {
        setStreak(0);
        setShakeTick((s) => s + 1);
        playSound('cancel');
        triggerHaptic('warning');
        showStamp(offendingWord ? `BUZZED! “${offendingWord}” −1` : 'BUZZED −1', 'tomato');
      } else {
        setStreak(0);
        setSkipsUsed((s) => s + 1);
        playSound('click_pallo');
        triggerHaptic('light');
        showStamp(skipRule === 'penalty' ? 'SKIP −1' : 'SKIPPED', 'sun');
      }

      const drawn = drawTabooCard(category, usedCardIds);
      setUsedCardIds(drawn.usedCardIds);
      setCurrentCard(drawn.card);
    },
    [currentCard, phase, skipRule, skipsUsed, teams, activeTeamIdx, streak, category, usedCardIds, playSound, triggerHaptic, showStamp]
  );

  // Flip a summary entry's outcome (Got it -> Buzzed -> Skipped -> Got it) to fix accidental taps!
  const cycleSummaryOutcome = (idx: number) => {
    const entry = summary[idx];
    if (!entry) return;
    playSound('click_pallo');
    const order: Outcome[] = ['got', 'buzzed', 'skipped'];
    const nextOutcome = order[(order.indexOf(entry.outcome) + 1) % order.length];
    const diff = deltaForOutcome(nextOutcome, skipRule) - deltaForOutcome(entry.outcome, skipRule);
    setSummary((prev) => prev.map((e, i) => (i === idx ? { ...e, outcome: nextOutcome } : e)));
    setTeams((prev) => prev.map((t, i) => (i === activeTeamIdx ? { ...t, score: Math.max(0, t.score + diff) } : t)));
  };

  const lockSummaryAndAdvance = () => {
    playSound('ready');
    const nextIdx = turnIndex + 1;
    if (nextIdx >= totalTurns) {
      const topScore = Math.max(...teams.map((t) => t.score));
      const tiedIndices = teams.map((t, i) => (t.score === topScore ? i : -1)).filter((i) => i >= 0);
      if (tiedIndices.length >= 2 && !overtime) {
        setOvertime(true);
        setOvertimeQueue(tiedIndices);
        setTurnIndex(0);
        setTotalTurns(tiedIndices.length);
        setRound((r) => r + 1);
        setSummary([]);
        setPhase('handoff');
        return;
      }
      setPhase('over');
      return;
    }
    setTurnIndex(nextIdx);
    if (!overtime) setRound(Math.floor(nextIdx / teams.length) + 1);
    setSummary([]);
    setPhase('handoff');
  };

  const resetToSetup = () => {
    deadlineRef.current = null;
    setPaused(false);
    setLeaveOpen(false);
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage blocked */
    }
    setPhase('setup');
  };

  const dock = useMemo(
    () => ({
      title: 'Redacted · party',
      helpId: 'taboo' as const,
      rules: TABOO_RULES,
      leaveLabel: phase === 'setup' ? 'Front page' : 'End party game',
      onLeave: phase === 'setup' ? () => router.push('/') : () => setLeaveOpen(true),
    }),
    [phase, router]
  );
  useGameDock(dock);

  const skipsLeft = skipRule === '3' ? Math.max(0, 3 - skipsUsed) : null;
  const urgent = phase === 'live' && remainingMs <= 10_000;
  const rankedTeams = useMemo(() => [...teams].sort((a, b) => b.score - a.score), [teams]);
  const turnNet = summary.reduce((sum, e) => sum + deltaForOutcome(e.outcome, skipRule), 0);

  return (
    <div className="fixed inset-x-0 z-10 flex flex-col bg-paper" style={{ top: 'var(--app-top, 0px)', height: 'var(--app-h, 100dvh)' }}>
      {/* Header */}
      <header className="relative shrink-0 border-b-2 border-ink bg-paper pt-[max(env(safe-area-inset-top),0.35rem)]">
        <div className="mx-auto flex h-12 w-full max-w-2xl items-center gap-2 px-3">
          <button
            type="button"
            onClick={() => (phase === 'setup' ? router.push('/') : setLeaveOpen(true))}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-md hover:bg-ink/[0.06]"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="grid h-7 w-7 shrink-0 -rotate-3 place-items-center rounded border-2 border-ink bg-sun text-on-sun shadow-print-sm">
            <Ban className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 truncate font-display text-[1.28rem] font-black leading-none">
            Redacted
            <span className="ml-1.5 hidden text-xs font-bold text-ink-soft sm:inline">Pass &amp; Play</span>
          </span>
          {overtime && phase !== 'setup' && (
            <span className="stamp shrink-0 text-[0.65rem] text-tomato">Overtime</span>
          )}
          <InlineDock className="shrink-0" />
        </div>
      </header>

      {/* Main Content */}
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex min-h-full w-full max-w-xl flex-col px-4 py-4">
          {phase === 'setup' && (
            <div className="space-y-4 pb-8">
              <div className="sheet p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-sun text-on-sun shadow-print-sm">
                    <Smartphone className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="kicker">Pass one phone</p>
                    <h1 className="font-display text-2xl font-black leading-tight">Living-room Taboo</h1>
                  </div>
                </div>

                {/* Teams */}
                <div className="mt-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-extrabold text-ink-soft">Teams ({teams.length})</p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={teams.length <= 2}
                        onClick={() => {
                          playSound('click_pallo');
                          setTeams((prev) => prev.slice(0, -1));
                        }}
                        className="grid h-7 w-7 place-items-center rounded-md border-[1.5px] border-ink bg-card disabled:opacity-40"
                        aria-label="Remove team"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={teams.length >= 4}
                        onClick={() => {
                          playSound('click_pallo');
                          setTeams((prev) => [...prev, TEAM_DEFAULTS[prev.length]]);
                        }}
                        className="grid h-7 w-7 place-items-center rounded-md border-[1.5px] border-ink bg-card disabled:opacity-40"
                        aria-label="Add team"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {teams.map((team, idx) => (
                      <div key={team.id} className="flex items-center gap-2 rounded-lg border-2 border-ink bg-card p-2">
                        <span className={cn('h-6 w-3 shrink-0 rounded-sm border border-ink', TONE_BG[team.tone])} />
                        <input
                          value={team.name}
                          onChange={(e) => {
                            const v = e.target.value.slice(0, 20);
                            setTeams((prev) => prev.map((t, i) => (i === idx ? { ...t, name: v } : t)));
                          }}
                          className="min-w-0 flex-1 bg-transparent font-display text-sm font-extrabold outline-none"
                          aria-label={`Team ${idx + 1} name`}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Deck */}
                <div className="mt-5">
                  <p className="text-xs font-extrabold text-ink-soft">Word deck</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {TABOO_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setCategory(cat);
                        }}
                        className={cn(
                          'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-extrabold transition-colors',
                          category === cat ? 'bg-sun text-on-sun shadow-print-sm' : 'bg-paper text-ink hover:bg-ink/[0.05]'
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Turn Timer & Rounds */}
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-ink-soft">Turn clock</p>
                    <div className="mt-1.5 flex gap-1">
                      {[45, 60, 90].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            playSound('click_pallo');
                            setTurnSeconds(s);
                          }}
                          className={cn(
                            'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black',
                            turnSeconds === s ? 'bg-ink text-paper' : 'bg-paper text-ink'
                          )}
                        >
                          {s}s
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-ink-soft">Rounds / team</p>
                    <div className="mt-1.5 flex gap-1">
                      {[2, 3, 4].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => {
                            playSound('click_pallo');
                            setRoundsPerTeam(r);
                          }}
                          className={cn(
                            'h-9 flex-1 rounded-lg border-2 border-ink text-xs font-black',
                            roundsPerTeam === r ? 'bg-ink text-paper' : 'bg-paper text-ink'
                          )}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Skip Rule */}
                <div className="mt-4">
                  <p className="text-xs font-extrabold text-ink-soft">Skip rule</p>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: '3', label: '3 free' },
                        { id: 'unlimited', label: 'Unlimited' },
                        { id: 'penalty', label: '−1 pt skip' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setSkipRule(opt.id);
                        }}
                        className={cn(
                          'h-9 rounded-lg border-2 border-ink text-xs font-black',
                          skipRule === opt.id ? 'bg-sun text-on-sun shadow-print-sm' : 'bg-paper text-ink'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={startMatch}
                className="btn-press h-14 w-full bg-sun text-lg text-on-sun [--press:4px]"
              >
                Start party game
              </button>
            </div>
          )}

          {phase === 'handoff' && (
            <div className="my-auto flex flex-col items-center gap-5 py-6 text-center">
              {/* Live Scoreboard Strip */}
              <div className="flex w-full flex-wrap justify-center gap-2">
                {teams.map((t, i) => (
                  <div
                    key={t.id}
                    className={cn(
                      'flex min-w-[7rem] items-center justify-between gap-2 rounded-xl border-2 border-ink px-3 py-1.5 shadow-print-sm',
                      i === activeTeamIdx ? TONE_BG[t.tone] : 'bg-card text-ink'
                    )}
                  >
                    <span className="truncate font-display text-sm font-extrabold">{t.name}</span>
                    <span className="numeral text-lg font-black">{t.score}</span>
                  </div>
                ))}
              </div>

              <div className="sheet w-full p-6">
                <p className="kicker">
                  {overtime ? 'Sudden Death Overtime' : `Round ${round} of ${roundsPerTeam}`}
                </p>
                <p className="mt-2 text-sm font-semibold text-ink-soft">Pass the phone to</p>
                <h2 className={cn('mt-1 font-display text-4xl font-black leading-tight', TONE_TEXT[activeTeam.tone])}>
                  {activeTeam.name}
                </h2>
                <p className="mt-3 text-sm text-ink-soft">
                  Keep the screen tilted away from your guessers! Hand the opposite side a peek to catch forbidden words.
                </p>
                <button
                  type="button"
                  onClick={revealAndStart}
                  className={cn('btn-press mt-6 h-14 w-full text-lg [--press:4px]', TONE_BG[activeTeam.tone])}
                >
                  Reveal card &amp; start ({turnSeconds}s)
                </button>
              </div>
            </div>
          )}

          {phase === 'live' && currentCard && (
            <div className="flex flex-1 flex-col justify-between gap-4 pb-2">
              {/* Top Clock & Streak */}
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      'numeral w-14 text-2xl font-black tabular-nums',
                      urgent && 'animate-bump text-tomato'
                    )}
                  >
                    {fmtClock(remainingMs)}
                  </span>
                  <div className="relative h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
                    <div
                      className={cn('absolute inset-y-0 left-0 transition-[width] duration-100 ease-linear', urgent ? 'bg-tomato' : 'bg-sun')}
                      style={{ width: `${Math.min(100, (remainingMs / (turnSeconds * 1000)) * 100)}%` }}
                    />
                  </div>
                  <span className={cn('numeral rounded-full border-2 border-ink px-2.5 py-0.5 text-sm font-black', TONE_BG[activeTeam.tone])}>
                    {activeTeam.score}
                  </span>
                </div>

                <div className="flex h-6 items-center justify-between text-xs font-extrabold">
                  <span className={TONE_TEXT[activeTeam.tone]}>{activeTeam.name}</span>
                  {stamp ? (
                    <span
                      key={stamp.id}
                      className={cn(
                        'animate-stamp-in rounded border-2 border-ink px-2 py-0.5 font-display text-xs font-black shadow-print-sm',
                        stamp.tone === 'kelly' && 'bg-kelly text-on-kelly',
                        stamp.tone === 'tomato' && 'bg-tomato text-on-tomato',
                        stamp.tone === 'sun' && 'bg-sun text-on-sun'
                      )}
                    >
                      {stamp.text}
                    </span>
                  ) : streak >= 2 ? (
                    <span className="inline-flex items-center gap-1 text-tomato">
                      <Flame className="h-3.5 w-3.5" /> {streak} streak
                    </span>
                  ) : (
                    <span className="text-ink-soft">Tap any redacted word to buzz</span>
                  )}
                </div>
              </div>

              {/* Giant Riso Dossier Card */}
              <div
                key={`${currentCard.id}-${shakeTick}`}
                className={cn(
                  'sheet my-auto overflow-hidden rounded-2xl border-2 border-ink shadow-print',
                  shakeTick > 0 && 'animate-[row-shake_360ms_ease-in-out]'
                )}
              >
                <div className="border-b-2 border-ink bg-sun px-5 py-5 text-center text-on-sun">
                  <p className="text-[0.68rem] font-black uppercase tracking-wider opacity-80">
                    {currentCard.category} · {currentCard.difficulty}
                  </p>
                  <h2 className="mt-1 font-display text-[clamp(2rem,8vw,2.75rem)] font-black uppercase leading-tight tracking-tight">
                    {currentCard.word}
                  </h2>
                </div>
                <div className="space-y-2 bg-card p-4">
                  <p className="text-center text-[0.68rem] font-black uppercase tracking-wider text-ink-soft">
                    Do not say
                  </p>
                  {currentCard.forbidden.map((fw) => (
                    <button
                      key={fw}
                      type="button"
                      onClick={() => recordOutcome('buzzed', fw)}
                      className="flex h-11 w-full items-center justify-between rounded-lg border-2 border-ink bg-ink px-4 font-display text-lg font-black uppercase tracking-wide text-paper transition-transform active:scale-[0.98] hover:bg-tomato hover:text-on-tomato"
                    >
                      <span className="mx-auto">{fw}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Thumb-Friendly Controls */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={skipRule === '3' && skipsUsed >= 3}
                  onClick={() => recordOutcome('skipped')}
                  className="btn-press h-16 flex-col gap-0.5 bg-card text-sm text-ink [--press:4px] disabled:opacity-40"
                >
                  <SkipForward className="h-5 w-5" />
                  <span>{skipsLeft !== null ? `Skip (${skipsLeft})` : 'Skip'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => recordOutcome('buzzed')}
                  className="btn-press h-16 flex-col gap-0.5 bg-tomato text-sm text-on-tomato [--press:4px]"
                >
                  <Ban className="h-5 w-5" />
                  <span>Buzzed −1</span>
                </button>
                <button
                  type="button"
                  onClick={() => recordOutcome('got')}
                  className="btn-press h-16 flex-col gap-0.5 bg-kelly text-sm text-on-kelly [--press:4px]"
                >
                  <Check className="h-5 w-5" strokeWidth={3} />
                  <span>Got it +1</span>
                </button>
              </div>
            </div>
          )}

          {phase === 'summary' && (
            <div className="space-y-4 pb-8">
              <div className="sheet p-5 text-center">
                <p className="kicker">Time’s up · {activeTeam.name}</p>
                <h2 className="mt-1 font-display text-4xl font-black">
                  {turnNet >= 0 ? `+${turnNet}` : turnNet} pts this turn
                </h2>
                <p className="mt-1 text-xs font-bold text-ink-soft">
                  Tap any card below to flip Got it / Buzzed / Skipped before continuing.
                </p>
              </div>

              {summary.length === 0 ? (
                <div className="sheet-flat p-6 text-center text-sm font-bold text-ink-soft">
                  No cards scored that turn. Ready for the next team!
                </div>
              ) : (
                <ul className="space-y-2">
                  {summary.map((entry, idx) => (
                    <li key={`${entry.card.id}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => cycleSummaryOutcome(idx)}
                        className="sheet-flat flex w-full items-center justify-between gap-3 rounded-xl border-2 border-ink bg-card px-4 py-3 text-left transition-transform active:scale-[0.99]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-display text-lg font-black uppercase">{entry.card.word}</p>
                          <p className="text-[0.7rem] font-semibold text-ink-soft">
                            {entry.outcome === 'buzzed' && entry.offendingWord
                              ? `Caught saying “${entry.offendingWord}” · tap to change`
                              : 'Tap to flip outcome'}
                          </p>
                        </div>
                        <span
                          className={cn(
                            'inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-ink px-3 py-1 text-xs font-black uppercase',
                            entry.outcome === 'got' && 'bg-kelly text-on-kelly',
                            entry.outcome === 'buzzed' && 'bg-tomato text-on-tomato',
                            entry.outcome === 'skipped' && 'bg-sun text-on-sun'
                          )}
                        >
                          <RefreshCw className="h-3 w-3" />
                          {entry.outcome === 'got' ? 'Got it +1' : entry.outcome === 'buzzed' ? 'Buzzed −1' : skipRule === 'penalty' ? 'Skip −1' : 'Skipped'}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <button
                type="button"
                onClick={lockSummaryAndAdvance}
                className="btn-press h-14 w-full bg-ink text-lg text-paper [--press:4px]"
              >
                {turnIndex + 1 >= totalTurns ? 'See final scores' : 'Next turn'}
              </button>
            </div>
          )}

          {phase === 'over' && (
            <div className="my-auto space-y-5 pb-8 text-center">
              <div className="sheet p-6">
                <span className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-2xl border-2 border-ink bg-sun text-on-sun shadow-print-sm">
                  <Trophy className="h-7 w-7" />
                </span>
                <p className="kicker mt-3">{overtime ? 'Overtime finish' : 'Final standings'}</p>
                <h2 className="mt-1 font-display text-4xl font-black">
                  {rankedTeams[0]?.name} wins!
                </h2>

                <ol className="mt-5 space-y-2.5 text-left">
                  {rankedTeams.map((team, idx) => (
                    <li
                      key={team.id}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-xl border-2 border-ink px-4 py-3 shadow-print-sm',
                        idx === 0 ? TONE_BG[team.tone] : 'bg-card text-ink'
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span className="numeral text-lg font-black">{idx + 1}.</span>
                        {idx === 0 && <Crown className="h-4 w-4 shrink-0" />}
                        <span className="truncate font-display text-xl font-extrabold">{team.name}</span>
                      </span>
                      <span className="numeral text-2xl font-black">{team.score}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={startMatch}
                  className="btn-press h-13 w-full bg-sun py-3 text-base text-on-sun [--press:4px]"
                >
                  <RotateCcw className="h-4 w-4" /> Play again (fresh cards)
                </button>
                <button
                  type="button"
                  onClick={resetToSetup}
                  className="btn-press h-11 w-full bg-card text-sm [--press:3px]"
                >
                  Change teams &amp; rules
                </button>
                <button
                  type="button"
                  onClick={() => router.push('/')}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 text-sm font-bold text-ink-soft hover:text-ink"
                >
                  <Home className="h-4 w-4" /> Front page
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Auto-Pause Privacy Curtain (prevents peeking when tabbing out / locking phone) */}
      {phase === 'live' && paused && !leaveOpen && (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-ink/95 px-5 text-center text-paper"
          role="dialog"
          aria-modal="true"
          aria-label="Turn paused"
        >
          <button
            type="button"
            onClick={resumeTurn}
            className="flex max-w-xs flex-col items-center gap-4 rounded-2xl border-2 border-paper/40 bg-ink p-7"
          >
            <Ban className="h-10 w-10 text-sun" />
            <p className="font-display text-3xl font-black">Paused</p>
            <p className="text-sm font-semibold text-paper/80">
              Card hidden &amp; clock stopped at {fmtClock(pausedRemainingRef.current)}. Tap to resume.
            </p>
            <span className="btn-press mt-1 h-12 w-full bg-sun px-6 text-base text-on-sun [--press:3px]">
              Tap to resume
            </span>
          </button>
        </div>
      )}

      <LeaveMatchDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        mode="leave-party"
        title="End this party game?"
        description="Scores and cards for this Pass & Play session will be cleared."
        forfeitLabel="End game"
        onForfeit={resetToSetup}
      />
    </div>
  );
}
