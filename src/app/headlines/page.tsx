'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, Flame, LayoutGrid, Share2 } from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useSound } from '@/components/sound-provider';
import { ConnectionsBoard } from '@/components/play/connections-board';
import { GamePanel } from '@/components/play/game-surface';
import { markStandaloneDailyChanged } from '@/lib/play/daily-status';
import {
  CONNECTIONS_MAX_MISTAKES,
  CONNECTIONS_PUZZLES,
  CONNECTIONS_RULES,
  connectionsScore,
  dailyConnectionsPuzzle,
  evaluateConnectionsGuess,
  formatConnectionsShareGrid,
  pickConnectionsHint,
  shuffledTilesForPuzzle,
  type ConnectionsGuessLog,
  type ConnectionsPuzzle,
  type ConnectionsTier,
} from '@/lib/play/connections';
import { cn } from '@/lib/utils';

const STORE_KEY = 'wm:headlines:v1';

interface SavedRun {
  solvedTiers: ConnectionsTier[];
  mistakes: number;
  guesses: ConnectionsGuessLog[];
  hintWords: [string, string] | null;
  score: number;
  won: boolean;
  done: boolean;
}

interface StoreShape {
  dailyDate?: string;
  streak: number;
  lastWonDate?: string;
  runs: Record<string, SavedRun>;
}

function readStore(): StoreShape {
  if (typeof window === 'undefined') return { streak: 0, runs: {} };
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return { streak: 0, runs: {} };
    const parsed = JSON.parse(raw) as StoreShape;
    return {
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      lastWonDate: parsed.lastWonDate,
      runs: parsed.runs && typeof parsed.runs === 'object' ? parsed.runs : {},
    };
  } catch {
    return { streak: 0, runs: {} };
  }
}

function writeStore(s: StoreShape) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptyRun(): SavedRun {
  return { solvedTiers: [], mistakes: 0, guesses: [], hintWords: null, score: 0, won: false, done: false };
}

export default function HeadlinesPage() {
  const router = useRouter();
  const { playSound, triggerHaptic } = useSound();
  const todayStr = useMemo(() => utcToday(), []);
  const daily = useMemo(() => dailyConnectionsPuzzle(todayStr), [todayStr]);

  const [tab, setTab] = useState<'daily' | 'archive'>('daily');
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [store, setStore] = useState<StoreShape>({ streak: 0, runs: {} });
  const [feedback, setFeedback] = useState<{ text: string; tone: 'good' | 'warn' | 'bad' } | null>(null);
  const [shake, setShake] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      const loaded = readStore();
      setStore(loaded);
      const dailyIsDone = Boolean(loaded.runs?.[`daily:${todayStr}`]?.done);
      try {
        const qTab = new URLSearchParams(window.location.search).get('tab');
        if (qTab === 'archive') setTab('archive');
        else if (qTab === 'daily') setTab('daily');
        else if (dailyIsDone) setTab('archive');
      } catch {
        if (dailyIsDone) setTab('archive');
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [todayStr]);

  const dock = useMemo(
    () => ({
      title: 'Headlines · 4×4 Connections',
      helpId: 'connections' as const,
      rules: CONNECTIONS_RULES,
      leaveLabel: 'Back to Arcade',
      onLeave: () => router.push('/games?tab=arcade'),
    }),
    [router],
  );
  useGameDock(dock);

  const activePuzzle: ConnectionsPuzzle = useMemo(() => {
    if (tab === 'archive' && archiveId) {
      return CONNECTIONS_PUZZLES.find((p) => p.id === archiveId) ?? daily.puzzle;
    }
    return daily.puzzle;
  }, [tab, archiveId, daily.puzzle]);

  const runKey = tab === 'daily' ? `daily:${todayStr}` : `archive:${activePuzzle.id}`;
  const run = store.runs[runKey] ?? emptyRun();
  const dailyDone = Boolean(store.runs[`daily:${todayStr}`]?.done);
  const tiles = useMemo(() => shuffledTilesForPuzzle(activePuzzle, runKey), [activePuzzle, runKey]);

  const visibleGroups = useMemo(() => {
    if (run.done) return activePuzzle.groups;
    const solvedSet = new Set(run.solvedTiers);
    return activePuzzle.groups.filter((g) => solvedSet.has(g.tier));
  }, [activePuzzle.groups, run.done, run.solvedTiers]);

  const handleGuess = useCallback(
    (words: string[]) => {
      if (run.done) return;
      const evalRes = evaluateConnectionsGuess(activePuzzle, words, run.solvedTiers, run.guesses);
      if (!evalRes.ok && (evalRes.reason === 'invalid' || evalRes.reason === 'duplicate')) {
        playSound('cancel');
        setFeedback({ text: evalRes.message, tone: 'warn' });
        setShake(true);
        window.setTimeout(() => setShake(false), 360);
        return;
      }

      const nextSolved = evalRes.ok ? [...run.solvedTiers, evalRes.matchedTier] : [...run.solvedTiers];
      const nextMistakes = evalRes.ok ? run.mistakes : run.mistakes + 1;
      const won = nextSolved.length === 4;
      const done = won || nextMistakes >= CONNECTIONS_MAX_MISTAKES;
      const nextGuesses: ConnectionsGuessLog[] = [
        ...run.guesses,
        {
          words: words.map((w) => w.toUpperCase()) as [string, string, string, string],
          solvedTier: evalRes.ok ? evalRes.matchedTier : null,
          oneAway: !evalRes.ok && evalRes.oneAway,
          at: Date.now(),
        },
      ];
      const nextRun: SavedRun = {
        ...run,
        solvedTiers: nextSolved,
        mistakes: nextMistakes,
        guesses: nextGuesses,
        score: connectionsScore(nextSolved, nextMistakes, Boolean(run.hintWords)),
        won,
        done,
      };

      let nextStreak = store.streak;
      let nextLastWon = store.lastWonDate;
      if (tab === 'daily' && won && store.lastWonDate !== todayStr) {
        const yest = new Date(Date.parse(`${todayStr}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
        nextStreak = store.lastWonDate === yest ? store.streak + 1 : 1;
        nextLastWon = todayStr;
      }

      const nextStore: StoreShape = {
        streak: nextStreak,
        lastWonDate: nextLastWon,
        runs: { ...store.runs, [runKey]: nextRun },
      };
      setStore(nextStore);
      writeStore(nextStore);
    if (tab === 'daily' && nextRun.done) markStandaloneDailyChanged();

      if (evalRes.ok) {
        playSound('success_green');
        triggerHaptic('success');
        setFeedback({ text: done ? 'Front page cleared!' : evalRes.group.title, tone: 'good' });
      } else {
        playSound('cancel');
        triggerHaptic('warning');
        setFeedback({ text: evalRes.message, tone: evalRes.oneAway ? 'warn' : 'bad' });
        setShake(true);
        window.setTimeout(() => setShake(false), 380);
      }
    },
    [run, activePuzzle, store, tab, todayStr, runKey, playSound, triggerHaptic],
  );

  const handleHint = useCallback(() => {
    if (run.done || run.hintWords) return;
    const hint = pickConnectionsHint(activePuzzle, run.solvedTiers, runKey);
    if (!hint) return;
    const nextRun: SavedRun = {
      ...run,
      hintWords: hint.words,
      score: connectionsScore(run.solvedTiers, run.mistakes, true),
    };
    const nextStore: StoreShape = { ...store, runs: { ...store.runs, [runKey]: nextRun } };
    setStore(nextStore);
    writeStore(nextStore);
    setFeedback({ text: 'Two tiles highlighted (−150 pts).', tone: 'warn' });
  }, [run, activePuzzle, runKey, store]);

  const handleShare = async () => {
    const label = tab === 'daily' ? `Daily #${daily.editionNumber}` : activePuzzle.title;
    const text = formatConnectionsShareGrid(label, activePuzzle, run.guesses, run.won);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      playSound('success_green');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Headlines"
        onBack={() => router.push('/games?tab=arcade')}
        mode={{ icon: LayoutGrid, label: tab === 'daily' ? `Daily #${daily.editionNumber}` : 'Archive', detail: activePuzzle.title }}
        extra={
          store.streak > 0 ? (
            <span className="game-pill bg-sun text-on-sun">
              <Flame className="h-3.5 w-3.5" /> {store.streak}
            </span>
          ) : null
        }
      />

      {/* Tab switch (collapses Daily into a compact recap toggle once completed) */}
      {!dailyDone ? (
        <div className="my-3 flex justify-center">
          <div className="inline-flex rounded-full border-2 border-ink bg-card p-1 shadow-print-sm">
            {(
              [
                { id: 'daily', label: `Daily #${daily.editionNumber}` },
                { id: 'archive', label: `Archive (${CONNECTIONS_PUZZLES.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setFeedback(null);
                  setTab(t.id);
                  if (t.id === 'daily') setArchiveId(null);
                }}
                className={cn(
                  'h-8 rounded-full px-3.5 text-xs font-black transition-colors',
                  tab === t.id ? 'bg-cobalt text-on-cobalt' : 'text-ink-soft hover:text-ink',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="my-3 flex items-center justify-between gap-2">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-full border-2 border-ink bg-cobalt px-3 text-xs font-black text-on-cobalt shadow-print-sm">
            {tab === 'archive' ? <LayoutGrid className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
            {tab === 'archive' ? `Archive (${CONNECTIONS_PUZZLES.length})` : `Daily #${daily.editionNumber} Recap`}
          </span>
          <button
            type="button"
            onClick={() => {
              playSound('click_pallo');
              setFeedback(null);
              if (tab === 'archive') {
                setTab('daily');
                setArchiveId(null);
              } else {
                setTab('archive');
              }
            }}
            className="inline-flex h-8 items-center gap-1 rounded-full border-2 border-ink bg-card px-3 text-xs font-extrabold text-ink shadow-print-sm hover:bg-paper"
          >
            {tab === 'archive' ? `✓ Daily #${daily.editionNumber} Recap` : '← Back to Archive'}
          </button>
        </div>
      )}

      {tab === 'archive' && !archiveId ? (
        <ul className="grid grid-cols-1 gap-2.5 pb-10 sm:grid-cols-2">
          {CONNECTIONS_PUZZLES.map((p, idx) => {
            const saved = store.runs[`archive:${p.id}`];
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    playSound('pop_tap');
                    setFeedback(null);
                    setArchiveId(p.id);
                  }}
                  className="game-tile flex w-full items-center justify-between gap-2 p-3 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-[0.65rem] font-extrabold text-ink-soft">Edition #{idx + 1}</p>
                    <p className="truncate font-display text-sm font-black">{p.title}</p>
                  </div>
                  {saved?.done ? (
                    <span className={cn('game-pill shrink-0', saved.won ? 'bg-kelly text-on-kelly' : 'bg-tomato text-on-tomato')}>
                      {saved.won ? <Check className="h-3 w-3" /> : null}
                      {saved.score}
                    </span>
                  ) : saved && saved.guesses.length > 0 ? (
                    <span className="game-pill shrink-0 bg-sun text-on-sun">In progress</span>
                  ) : (
                    <span className="text-xs font-extrabold text-cobalt">Play →</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="space-y-3">
          <ConnectionsBoard
            title={activePuzzle.title}
            tiles={tiles}
            solvedGroups={visibleGroups}
            mistakes={run.mistakes}
            score={run.score}
            hintWords={run.hintWords}
            hintUsed={Boolean(run.hintWords)}
            done={run.done}
            won={run.won}
            feedback={feedback}
            shake={shake}
            onSubmit={handleGuess}
            onHint={handleHint}
            nextLabel={tab === 'archive' ? 'Back to Archive' : 'Browse Archive'}
            onNext={() => {
              setFeedback(null);
              setTab('archive');
              setArchiveId(null);
            }}
            bottomSlot={
              run.done ? (
                <GamePanel className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-black">Share your grid</p>
                    <p className="text-[0.68rem] font-semibold text-ink-soft">
                      {run.guesses.length} guesses · {run.score} pts
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleShare()}
                    className="btn-press h-9 shrink-0 bg-cobalt px-3.5 text-xs text-on-cobalt [--press:2px]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy grid'}
                    {!copied && <Copy className="hidden h-3 w-3 sm:inline" />}
                  </button>
                </GamePanel>
              ) : null
            }
          />
        </div>
      )}
    </div>
  );
}
