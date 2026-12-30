'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { onValue, ref, set } from 'firebase/database';
import { BookOpen, Bot, Crown, Handshake, Info, LogOut, Search, Swords, User } from 'lucide-react';

import { GameBanner, type BannerPlayer } from '@/components/game/game-banner';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { useFirebase } from '@/components/firebase-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { PlayerName } from '@/components/profile/player-name';
import { ProfileFrame } from '@/components/profile-frame';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { socialPost } from '@/lib/social-client';
import {
  botWordSearchRun,
  generateWordSearch,
  WORD_SEARCH_SIZE_MAP,
  wordSearchScore,
  type WordSearchSetup,
} from '@/lib/play/word-search';
import { cn } from '@/lib/utils';

import { CountdownOverlay } from './countdown-overlay';
import { howToSteps } from './how-to';
import { LobbyInviteBar } from './lobby-invite-bar';
import { LobbyBotSwitch } from './lobby-bot-switch';
import { ModeInfoPanel } from './mode-kit';
import { PairRecord } from './pair-record';
import { ResultActions } from './result-actions';
import { ResultStamp } from './result-stamp';
import { WordInspectorModal } from './word-inspector-modal';
import { WordSearchBoard } from './word-search-board';
import type { PlayView } from './use-play';

export type WordSearchPlayView = PlayView & {
  wordsearch: WordSearchSetup & {
    found: Record<string, string[]>;
    foundCounts: Record<string, number>;
    hints: Record<string, number>;
  };
};

type WsLive = { foundCount: number; total: number; score: number; finished: boolean };

function useWsLive(playId: string, other: string | null) {
  const { rtdb } = useFirebase();
  const [live, setLive] = useState<WsLive | null>(null);
  useEffect(() => {
    if (!rtdb || !other) return;
    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${other}/ws`),
      (snap) => setLive((snap.val() as WsLive | null) ?? null),
      () => {}
    );
  }, [rtdb, playId, other]);
  return live;
}

function useWsPublish(playId: string) {
  const { rtdb, userId } = useFirebase();
  return useCallback(
    (payload: WsLive) => {
      if (!rtdb || !userId) return;
      void set(ref(rtdb, `games/play_${playId}/typing/${userId}/ws`), payload).catch(() => {});
    },
    [rtdb, userId, playId]
  );
}

export function WordSearchPlayRoom({
  view,
  me,
  act,
  setView,
  bump,
  here,
  focused = {},
  connected = true,
  players,
  onLeave,
}: {
  view: WordSearchPlayView;
  me: string;
  act: (action: string, extra?: Record<string, unknown>) => Promise<PlayView>;
  setView: (v: PlayView | null) => void;
  bump: () => void;
  here: Record<string, boolean>;
  focused?: Record<string, boolean>;
  connected?: boolean;
  players?: BannerPlayer[];
  onLeave: () => void;
}) {
  const isPlayer = view.players.includes(me);
  const other = view.players.find((p) => p !== me) ?? null;
  const social = view.style === 'pvp' || view.style === 'coop';
  const live = useWsLive(view.id, social && isPlayer ? other : null);
  const started = Boolean(view.startedAt[me]) || !social;
  const running = isPlayer && view.status !== 'done' && started && !view.finishedAt[me];
  const sizeMeta = WORD_SEARCH_SIZE_MAP.get(view.wordsearch.size);

  let body: React.ReactNode = null;
  if (!isPlayer) {
    if (view.status === 'open') body = <JoinWsCard view={view} act={act} />;
    else if (view.status === 'done') body = <WsResults view={view} me={me} spectator />;
    else body = <div className="mt-16 text-center font-display text-2xl font-bold">Both seats are taken.</div>;
  } else if (view.status === 'done') {
    body = <WsResults view={view} me={me} />;
  } else if (view.finishedAt[me]) {
    body = <WsWaiting view={view} me={me} other={other} live={live} act={act} onLeave={onLeave} />;
  } else if (!started) {
    body = <WsReady view={view} me={me} other={other} act={act} onLeave={onLeave} />;
  } else if (running) {
    body = <WsRunning view={view} me={me} other={other} live={live} setView={setView} bump={bump} />;
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-4xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Word Search"
        onBack={onLeave}
        mode={{
          icon:
            view.style === 'coop'
              ? Handshake
              : view.style === 'pvp'
                ? Swords
                : view.style === 'bot'
                  ? Bot
                  : User,
          label:
            view.style === 'coop'
              ? 'Co-op'
              : view.style === 'pvp'
                ? '1v1 Race'
                : view.style === 'bot'
                  ? 'Vs bot'
                  : 'Solo',
          detail: sizeMeta?.label ?? '10×10',
        }}
        players={players}
      >
        {view.status !== 'done' && social && (
          <MatchStatusBar
            connected={connected}
            peerName={other ? (view.names[other] ?? 'Opponent') : null}
            peerHere={other ? Boolean(here[other]) : undefined}
            peerFocused={other ? Boolean(focused[other]) : undefined}
            className="mb-1"
          />
        )}
      </GameBanner>
      {body}
    </div>
  );
}

function JoinWsCard({ view, act }: { view: WordSearchPlayView; act: (a: string) => Promise<PlayView> }) {
  const { playSound } = useSound();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const host = view.names[view.createdBy] ?? 'A friend';
  const join = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('join');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t join');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="mx-auto mt-8 w-full max-w-md">
      <div className="sheet p-6 text-center">
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-pink text-on-pink shadow-print-sm">
          <Search className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">{view.style === 'coop' ? 'Co-op Word Search' : 'Word Search Race'}</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> invited you
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {WORD_SEARCH_SIZE_MAP.get(view.wordsearch.size)?.label ?? 'Classic 10×10'} · Same magazine puzzle grid!
        </p>
        {err && <p className="mt-3 text-sm font-bold text-tomato">{err}</p>}
        <button type="button" disabled={busy} onClick={() => void join()} className="btn-press mt-5 h-12 w-full bg-pink text-on-pink [--press:4px]">
          {busy ? 'Joining…' : 'Join grid'}
        </button>
      </div>
    </section>
  );
}

function WsReady({
  view,
  me,
  other,
  act,
  onLeave,
}: {
  view: WordSearchPlayView;
  me: string;
  other: string | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const { playSound, playCue } = useSound();
  const [count, setCount] = useState<number | null>(null);
  const [info, setInfo] = useState(false);
  useScrollLock(count !== null || info);

  useEffect(() => {
    if (count === null) return;
    playCue({ kind: 'countdown', step: count });
    if (count === 0) {
      void act('start').catch(() => setCount(null));
      return;
    }
    const t = window.setTimeout(() => setCount((c) => (c === null ? null : c - 1)), 700);
    return () => window.clearTimeout(t);
  }, [count, act, playCue]);

  const url = typeof window === 'undefined' ? `/play/${view.id}` : `${window.location.origin}/play/${view.id}`;
  const isOpenSoloHost = view.status === 'open' && view.createdBy === me && view.players.length === 1;
  return (
    <section className="mx-auto mt-2.5 w-full max-w-md space-y-2.5 pb-6">
      <div className="sheet overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print">
        <div className="bg-pink px-4 py-2.5 text-on-pink">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[0.68rem] font-extrabold opacity-85">{view.style === 'coop' ? 'Co-op Team Grid' : 'Head-to-Head Race'}</p>
              <h2 className="font-display text-xl font-black leading-none">
                {WORD_SEARCH_SIZE_MAP.get(view.wordsearch.size)?.label ?? 'Classic 10×10'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setInfo(true)}
              className="inline-flex h-7 items-center gap-1 rounded-full border-2 border-ink bg-paper px-2.5 text-xs font-bold text-ink"
            >
              <Info className="h-3 w-3" /> Rules
            </button>
          </div>
        </div>
        <div className="px-3.5 py-2 text-center text-xs font-semibold text-ink-soft">
          {view.style === 'coop'
            ? 'Find every word together — your partner’s highlights appear live in cobalt!'
            : 'Exact same magazine grid for both players. Clear all words fastest to win.'}
        </div>
      </div>

      {view.status === 'open' && (
        <LobbyInviteBar
          code={view.id}
          url={url}
          isPrivate={!view.isPublic}
          canToggleVisibility={view.createdBy === me}
          onToggleVisibility={(nextPublic) => act('visibility', { isPublic: nextPublic })}
          initialInvitedUids={view.invitedUids ?? []}
          inviteTarget={{ kind: 'play', playId: view.id, gameTitle: 'Word Search', url }}
        />
      )}
      {other && <PairRecord other={other} otherName={view.names[other]} mode="wordsearch" kind={view.style === 'coop' ? 'coop' : 'pvp'} />}

      {isOpenSoloHost && (view.style === 'pvp' || view.style === 'coop') && (
        <LobbyBotSwitch
          variant="card"
          onConfirm={view.style === 'pvp' ? (bot) => act('switch_to_bot', { bot }) : undefined}
          onSolo={() => act('switch_to_solo')}
        />
      )}

      <div className="space-y-1.5">
        <button
          type="button"
          disabled={count !== null}
          onClick={() => {
            playSound('ready');
            setCount(3);
          }}
          className="btn-press h-12 w-full bg-pink text-base text-on-pink [--press:4px]"
        >
          Start puzzle
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-xs font-bold text-ink-soft hover:border-tomato hover:text-tomato"
        >
          <LogOut className="h-3.5 w-3.5" /> Leave lobby
        </button>
      </div>

      {info && (
        <div className="fixed inset-0 z-50">
          <ModeInfoPanel open onClose={() => setInfo(false)} accent="pink" title="Word Search" steps={howToSteps('wordsearch')} />
        </div>
      )}
      <CountdownOverlay count={count} accent="pink" />
    </section>
  );
}

function WsRunning({
  view,
  me,
  other,
  live,
  setView,
  bump,
}: {
  view: WordSearchPlayView;
  me: string;
  other: string | null;
  live: WsLive | null;
  setView: (v: PlayView | null) => void;
  bump: () => void;
}) {
  const publish = useWsPublish(view.id);
  const puzzle = useMemo(
    () => generateWordSearch(view.seed, view.wordsearch.size, view.wordsearch.themeId),
    [view.seed, view.wordsearch.size, view.wordsearch.themeId]
  );
  const [optimisticMine, setOptimisticMine] = useState<string[]>([]);
  const [hints, setHints] = useState(() => view.wordsearch.hints?.[me] ?? 0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const serverMine = useMemo(() => view.wordsearch.found?.[me] ?? [], [view.wordsearch.found, me]);
  const myWords = useMemo(() => Array.from(new Set([...serverMine, ...optimisticMine])), [serverMine, optimisticMine]);
  const partnerWords = useMemo(
    () => (view.style === 'coop' && other ? (view.wordsearch.found?.[other] ?? []) : []),
    [view.style, other, view.wordsearch.found]
  );

  useEffect(() => {
    const t0 = view.startedAt[me] ?? Date.now();
    const t = window.setInterval(() => setElapsedMs(Date.now() - t0), 500);
    return () => window.clearInterval(t);
  }, [view.startedAt, me]);

  const myScore = wordSearchScore(myWords.length, puzzle.words.length, elapsedMs, hints);

  useEffect(() => {
    if (view.style !== 'pvp') return;
    publish({
      foundCount: myWords.length,
      total: puzzle.words.length,
      score: myScore,
      finished: myWords.length >= puzzle.words.length,
    });
  }, [view.style, publish, myWords.length, puzzle.words.length, myScore]);

  const botRun = useMemo(
    () => (view.style === 'bot' ? botWordSearchRun(view.seed, puzzle, view.bot ?? 'steady') : null),
    [view.style, view.seed, puzzle, view.bot]
  );
  const rivalFound =
    view.style === 'bot'
      ? (botRun?.steps.filter((s) => s.at <= elapsedMs).length ?? 0)
      : (live?.foundCount ?? (other ? (view.wordsearch.foundCounts?.[other] ?? 0) : 0));
  const rivalName = view.style === 'bot' ? 'Bot' : other ? (view.names[other] ?? 'Rival') : null;

  const handleFound = async (word: string) => {
    setOptimisticMine((prev) => (prev.includes(word) ? prev : [...prev, word]));
    try {
      const res = await socialPost<{ ok: boolean; view: WordSearchPlayView }>(`/api/play/${view.id}`, {
        action: 'ws_word',
        word,
      });
      bump();
      setView(res.view);
    } catch {
      /* keep optimistic state until refresh */
    }
  };

  const handleHint = () => {
    setHints((h) => h + 1);
    void socialPost(`/api/play/${view.id}`, { action: 'ws_hint' }).catch(() => {});
  };

  const secs = Math.floor(elapsedMs / 1000);
  const clockStr = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

  return (
    <div className="mt-2 pb-6">
      <WordSearchBoard
        puzzle={puzzle}
        foundWords={myWords}
        partnerWords={partnerWords}
        hintsUsed={hints}
        onFoundWord={(w) => void handleFound(w)}
        onUseHint={handleHint}
        topSlot={
          <div className="flex w-full max-w-[26rem] items-center justify-between gap-2 text-xs font-extrabold">
            <span className="numeral rounded-full border-[1.5px] border-ink bg-card px-2.5 py-0.5">{clockStr}</span>
            {rivalName && view.style !== 'coop' && (
              <span className="truncate rounded-full border-[1.5px] border-ink/30 bg-paper px-2.5 py-0.5 text-ink-soft">
                {rivalName}: <span className="numeral font-black text-ink">{rivalFound}/{puzzle.words.length}</span>
              </span>
            )}
            <span className="numeral rounded-full border-[1.5px] border-ink bg-ink px-2.5 py-0.5 text-paper">
              {myScore.toLocaleString()} pts
            </span>
          </div>
        }
      />
    </div>
  );
}

function WsWaiting({
  view,
  me,
  other,
  live,
  act,
  onLeave,
}: {
  view: WordSearchPlayView;
  me: string;
  other: string | null;
  live: WsLive | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const puzzle = useMemo(
    () => generateWordSearch(view.seed, view.wordsearch.size, view.wordsearch.themeId),
    [view.seed, view.wordsearch.size, view.wordsearch.themeId]
  );
  const myCount = view.wordsearch.found?.[me]?.length ?? 0;
  return (
    <section className="mx-auto mt-8 w-full max-w-md space-y-4 text-center">
      <p className="font-display text-3xl font-extrabold">Grid cleared!</p>
      <p className="numeral text-5xl font-black">
        {myCount}/{puzzle.words.length}
      </p>
      <p className="text-sm font-semibold text-ink-soft">
        {other
          ? `Waiting for ${view.names[other] ?? 'your rival'} (${live?.foundCount ?? view.wordsearch.foundCounts?.[other] ?? 0}/${puzzle.words.length} found).`
          : 'Waiting for an opponent to join.'}
      </p>
      {!other && view.status === 'open' && view.style === 'pvp' && view.createdBy === me && (
        <LobbyBotSwitch variant="card" settled onConfirm={(bot) => act('switch_to_bot', { bot })} onSolo={() => act('switch_to_solo')} />
      )}
      <button
        type="button"
        onClick={onLeave}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft hover:border-tomato hover:text-tomato"
      >
        <LogOut className="h-4 w-4" /> Leave to front page
      </button>
    </section>
  );
}

function WsResults({ view, me, spectator }: { view: WordSearchPlayView; me: string; spectator?: boolean }) {
  const fx = useFx();
  const { claim } = useRewards();
  const puzzle = useMemo(
    () => generateWordSearch(view.seed, view.wordsearch.size, view.wordsearch.themeId),
    [view.seed, view.wordsearch.size, view.wordsearch.themeId]
  );
  const [inspectWord, setInspectWord] = useState<string | null>(null);
  const r = view.result;
  const other = view.players.find((p) => p !== me) ?? null;
  const left = spectator ? view.players[0] : me;
  const right = view.style === 'bot' ? 'bot' : spectator ? (view.players[1] ?? null) : other;
  const nameOf = (p: string | null) => (p === 'bot' ? 'Bot' : p ? (view.names[p] ?? 'Player') : '');
  const scoreOf = (p: string | null) => (p === 'bot' ? (r?.bot?.score ?? 0) : p ? (r?.scores[p] ?? 0) : 0);
  const outcome =
    spectator || view.style === 'solo' || view.style === 'coop'
      ? null
      : r?.winner === 'draw'
        ? 'draw'
        : r?.winner === me
          ? 'win'
          : 'loss';

  const fired = useRef(false);
  useEffect(() => {
    if (fired.current || !r || spectator) return;
    fired.current = true;
    const pay = () => void claim({ source: 'play', id: view.id });
    if (outcome) {
      void fx
        .fire({
          kind: 'game',
          recapKey: JSON.stringify([me, view.id]),
          outcome,
          mode: view.style === 'bot' ? 'solo' : 'pvp',
          title: outcome === 'win' ? 'You win!' : outcome === 'loss' ? `${nameOf(right)} wins` : 'Dead heat',
          detail: `${scoreOf(left).toLocaleString()} to ${scoreOf(right).toLocaleString()}`,
        })
        .then(pay);
    } else {
      pay();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r]);

  return (
    <section className="mx-auto mt-4 w-full max-w-lg space-y-4 pb-10">
      <div className="pt-2 text-center">
        {outcome && <ResultStamp outcome={outcome} />}
        {(view.style === 'solo' || view.style === 'coop') && (
          <p className="kicker">{view.style === 'coop' ? 'Team cleared!' : 'Puzzle solved!'}</p>
        )}
        <p className="mt-1 font-display text-2xl font-black">{puzzle.themeTitle}</p>
      </div>

      <div className={cn('grid items-end gap-3 text-center', right && view.style !== 'coop' ? 'grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]' : 'grid-cols-1')}>
        {[left, ...(right && view.style !== 'coop' ? [right] : [])].map((p, idx) => (
          <div key={p} className="contents">
            {idx === 1 && <span className="pb-6 font-display text-xl font-black text-ink-soft">vs</span>}
            <div className="min-w-0 animate-press-in" style={{ '--d': `${idx * 100}ms` } as CSSProperties}>
              {p !== 'bot' && <ProfileFrame uid={p} name={nameOf(p)} size={56} tone={idx ? 'cobalt' : 'pink'} className="mb-1.5" />}
              <p className="truncate font-display text-base font-bold">{p === 'bot' ? 'Bot' : <PlayerName uid={p} name={nameOf(p)} />}</p>
              <p className="numeral flex items-center justify-center gap-1 text-[clamp(1.6rem,8vw,2.25rem)] font-black">
                {r?.winner === p && <Crown className="h-5 w-5 fill-sun text-ink" />}
                {scoreOf(p).toLocaleString()}
              </p>
            </div>
          </div>
        ))}
      </div>

      {!spectator && (
        <ResultActions
          id={view.id}
          rematchId={view.rematchId}
          label={view.style === 'pvp' || view.style === 'coop' ? 'Rematch' : 'Next grid'}
          tone="bg-pink text-on-pink"
        />
      )}

      <div className="sheet-flat rounded-2xl border-2 border-ink bg-card p-3.5 shadow-print-sm">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="font-display text-sm font-black">Words found</p>
          <span className="inline-flex items-center gap-1 text-[0.65rem] font-bold text-ink-soft">
            <BookOpen className="h-3 w-3" /> Tap for meaning
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {puzzle.words.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setInspectWord(w)}
              className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-ink bg-paper px-2 py-1 text-xs font-black uppercase text-ink hover:bg-sun/35"
            >
              {w}
              <BookOpen className="h-2.5 w-2.5 opacity-60" />
            </button>
          ))}
        </div>
      </div>

      <WordInspectorModal
        word={inspectWord}
        words={puzzle.words}
        onSelectWord={setInspectWord}
        onClose={() => setInspectWord(null)}
      />
    </section>
  );
}
