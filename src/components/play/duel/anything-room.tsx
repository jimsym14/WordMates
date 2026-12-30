'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowLeftRight, Armchair, Check, ChevronDown, Dices, Flag, Handshake, HelpCircle, Home, Lock, LogOut, RotateCcw, Send, Target, X } from 'lucide-react';

import { InlineDock } from '@/components/dock/corner-dock';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { ProfileFrame } from '@/components/profile-frame';
import { useLooks, type PlayerLooks } from '@/components/cosmetics/use-looks';
import { NameInk } from '@/components/cosmetics/looks';
import { useSound } from '@/components/sound-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { useVisualViewport } from '@/hooks/use-visual-viewport';
import {
  ASK_BUDGET,
  DUEL_WINS,
  GUESS_ANSWERS,
  NUANCED_ANSWERS,
  OPEN_ANSWER_LABEL,
  OPEN_ANSWER_TONE,
  OPEN_ANSWERS,
  openSolved,
  type DuelState,
  type OpenAnswer,
  type OpenQ,
} from '@/lib/play/modes';
import { cn } from '@/lib/utils';
import { LobbyInviteBar } from '@/components/play/lobby-invite-bar';
import { ResultStamp } from '@/components/play/result-stamp';
import type { PlayView } from '@/components/play/use-play';

import { DicePair, dieInk, inkKey, type DieInk } from './dice';

type Act = (action: string, extra?: Record<string, unknown>) => Promise<PlayView>;

const TONE_CLS = { yes: 'bg-kelly text-on-kelly', no: 'bg-tomato text-on-tomato', mid: 'bg-sun text-on-sun' } as const;

/**
 * Twenty-One, Anything, as one chat between two people.
 *   1. Settle who asks: throw dice (first to two rounds), or both vote to agree
 *      and name the asker until the names match.
 *   2. The winner writes a secret.
 *   3. The asker has 21 questions; the other answers yes, no, or a shade between.
 * The whole screen tracks the visible viewport, so the composer sits right on the keyboard.
 */
export function AnythingRoom({
  view,
  me,
  act,
  here,
  focused = {},
  connected = true,
  shaking,
  setShaking,
  onLeave,
  onNoContest,
}: {
  view: PlayView;
  me: string;
  act: Act;
  here: Record<string, boolean>;
  focused?: Record<string, boolean>;
  connected?: boolean;
  shaking: Record<string, boolean>;
  setShaking: (on: boolean) => void;
  onLeave: () => void;
  onNoContest?: () => void;
}) {
  useScrollLock(true);
  const router = useRouter();
  const { keyboardOpen } = useVisualViewport();
  const duel = view.duel as DuelState;
  const amIn = view.players.includes(me);
  const other = view.players.find((p) => p !== me) ?? null;
  const name = useCallback((p: string | null) => (p === me ? 'You' : p ? (view.names[p] ?? 'Player') : 'Your friend'), [me, view.names]);
  const them = other ? (view.names[other] ?? 'Your friend') : 'Your friend';
  const done = view.status === 'done';

  // Each seat's colour comes from their name colour; if both match, the guest takes the other one.
  const myLooks = useLooks(me);
  const theirLooks = useLooks(other ?? view.createdBy);
  const myKey = inkKey(myLooks?.ink, 'pink');
  const theirKey0 = inkKey(theirLooks?.ink, 'cobalt');
  const theirKey = theirKey0 === myKey ? (myKey === 'cobalt' ? 'pink' : 'cobalt') : theirKey0;
  const inks: Record<string, DieInk> = { [me]: dieInk(myKey, 'pink'), ...(other ? { [other]: dieInk(theirKey, 'cobalt') } : {}) };

  const asker = duel.asker;
  const chooser = duel.chooser;
  const log: OpenQ[] = asker ? (view.qa[asker] ?? []) : [];
  const used = log.length;
  const pending = log.length > 0 && !log[log.length - 1].a ? log.length - 1 : -1;
  const solved = openSolved(log);

  // Cue when it becomes my move.
  const { playSound, playCue } = useSound();
  const turn: string | null = done
    ? null
    : duel.phase === 'pick'
      ? chooser
      : duel.phase === 'play'
        ? pending >= 0
          ? chooser
          : asker
        : null;
  const myMove = turn === me;
  const lastMove = useRef(myMove);
  useEffect(() => {
    if (myMove && !lastMove.current) playCue({ kind: 'reveal', marks: ['present'], staggerMs: 0, flipMs: 180 });
    lastMove.current = myMove;
  }, [myMove, playCue]);

  // Both voted after the round: show the call for a beat, then walk into the next round together.
  useEffect(() => {
    if (!done || !view.rematchId || !view.next?.outcome) return;
    const t = window.setTimeout(() => router.replace(`/play/${view.rematchId}`), 1500);
    return () => window.clearTimeout(t);
  }, [done, view.rematchId, view.next?.outcome, router]);

  /* ── stream ── */
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const items = useMemo(() => buildStream(view, me, name), [view, me, name]);
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [items.length, duel.phase, pending, keyboardOpen, done]);
  useEffect(() => {
    const el = listRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const run = async (action: string, extra: Record<string, unknown> = {}) => {
    try {
      await act(action, extra);
      return null;
    } catch (e) {
      playSound('cancel');
      return e instanceof Error ? e.message : 'That didn’t go through';
    }
  };

  const bothAgree = Boolean(other) && view.players.every((p) => duel.method[p] === 'agree');
  const round = view.round ?? 1;
  const left = ASK_BUDGET - used;

  // Asker's equipped board paper sets the room backdrop once decided.
  const askerPaper = asker ? (asker === me ? myLooks?.paper : theirLooks?.paper) : myLooks?.paper;
  const hasBoardPaper = Boolean(askerPaper && askerPaper !== 'plain');

  // Track completed toss rounds so every newly completed round (including the decider!)
  // plays a focused center-screen 3D dice showdown before settling into history.
  const completedRolls = useMemo(() => {
    if (!other) return [];
    return duel.rolls
      .map((r, idx) => ({ idx, r }))
      .filter(({ r }) => Boolean(r[me] && r[other]));
  }, [duel.rolls, me, other]);

  const seenRoundsRef = useRef<Set<number> | null>(null);
  const [showdownQueue, setShowdownQueue] = useState<{ idx: number; n: number; myRoll: Roll; theirRoll: Roll; myScore: number; theirScore: number; winner: string | null; final: boolean }[]>([]);
  const activeShowdown = showdownQueue[0] ?? null;

  useEffect(() => {
    if (!other) {
      seenRoundsRef.current = new Set();
      return;
    }
    if (seenRoundsRef.current === null) {
      // Initial mount: don't replay past rolls from an already-in-progress game.
      seenRoundsRef.current = new Set(completedRolls.map((x) => x.idx));
      return;
    }
    const fresh: typeof showdownQueue = [];
    let ms = 0;
    let ts = 0;
    for (const { idx, r } of completedRolls) {
      const mr = r[me];
      const tr = r[other];
      const sm = sum(mr);
      const st = sum(tr);
      const w: string | null = sm === st ? null : sm > st ? me : other;
      if (w === me) ms += 1;
      else if (w === other) ts += 1;
      if (!seenRoundsRef.current.has(idx)) {
        seenRoundsRef.current.add(idx);
        fresh.push({
          idx,
          n: idx + 1,
          myRoll: mr,
          theirRoll: tr,
          myScore: ms,
          theirScore: ts,
          winner: w,
          final: Boolean(w && (w === me ? ms : ts) >= DUEL_WINS),
        });
      }
    }
    if (fresh.length > 0) {
      setShowdownQueue((prev) => [...prev, ...fresh]);
    }
  }, [completedRolls, me, other]);

  // Cue when opponent sits down at an open table.
  const prevOtherRef = useRef<string | null>(other);
  const [joinBanner, setJoinBanner] = useState<string | null>(null);
  useEffect(() => {
    if (other && !prevOtherRef.current) {
      playSound('ready');
      setJoinBanner(`${view.names[other] ?? 'Your friend'} sat down — roll for first!`);
      const t = window.setTimeout(() => setJoinBanner(null), 3200);
      prevOtherRef.current = other;
      return () => window.clearTimeout(t);
    }
    prevOtherRef.current = other;
  }, [other, view.names, playSound]);

  // Offer calm no-contest after opponent stays offline >60s.
  const [peerOfflineLong, setPeerOfflineLong] = useState(false);
  useEffect(() => {
    if (!other || done || here[other]) {
      setPeerOfflineLong(false);
      return;
    }
    const t = window.setTimeout(() => setPeerOfflineLong(true), 60_000);
    return () => window.clearTimeout(t);
  }, [other, done, here]);

  const dismissShowdown = useCallback(() => {
    setShowdownQueue((prev) => prev.slice(1));
  }, []);

  if (!amIn) return <JoinStage view={view} act={act} onLeave={onLeave} />;

  return (
    <div className="fixed inset-x-0 z-10 flex flex-col bg-paper" style={{ top: 'var(--app-top, 0px)', height: 'var(--app-h, 100dvh)' }}>
      <header className="relative shrink-0 border-b-2 border-ink bg-paper pt-[max(env(safe-area-inset-top),0.35rem)]">
        <div className="mx-auto flex h-12 w-full max-w-2xl items-center gap-1.5 px-2 sm:gap-2">
          <button type="button" onClick={onLeave} className="grid h-10 w-10 shrink-0 place-items-center rounded-md hover:bg-ink/[0.06]" aria-label="Leave game">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
            <span className="masthead whitespace-nowrap py-1 pr-1 text-[clamp(1.05rem,5.6vw,1.5rem)] leading-tight sm:text-[1.7rem]">Anything</span>
            {round > 1 && (
              <span className={cn('numeral hidden shrink-0 rounded-full border-2 border-ink bg-sun text-[0.68rem] sm:inline-flex font-black leading-5 text-on-sun', keyboardOpen ? 'px-1.5' : 'px-2')}>
                {keyboardOpen ? (
                  <>
                    <span className="sm:hidden">R{round}</span>
                    <span className="hidden sm:inline">Round {round}</span>
                  </>
                ) : (
                  `Round ${round}`
                )}
              </span>
            )}
          </div>
          {keyboardOpen && duel.phase === 'play' && !done && <LeftPill left={left} solved={solved} compact />}
          <InlineDock className="shrink-0" compact settingsOnly={keyboardOpen} />
        </div>
        {!(keyboardOpen && typeof window !== 'undefined' && window.innerWidth < 640) && (
          <div className="mx-auto grid w-full max-w-2xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-3 pb-3 pt-1">
            <Seat uid={me} name={view.names[me] ?? 'You'} you looks={myLooks} ink={inks[me]} role={roleOf(duel, me)} here focused turn={turn === me} wins={duel.phase === 'decide' ? (duel.wins[me] ?? 0) : null} shaking={false} />
            <Center view={view} duel={duel} used={used} solved={solved} inks={inks} me={me} other={other} />
            {other ? (
              <Seat uid={other} name={them} looks={theirLooks} ink={inks[other]} role={roleOf(duel, other)} here={Boolean(here[other])} focused={Boolean(focused[other])} turn={turn === other} wins={duel.phase === 'decide' ? (duel.wins[other] ?? 0) : null} shaking={Boolean(shaking[other])} right />
            ) : (
              <EmptySeat />
            )}
          </div>
        )}
        {view.status !== 'done' && (
          <MatchStatusBar
            connected={connected}
            peerName={other ? them : null}
            peerHere={other ? Boolean(here[other]) : undefined}
            peerFocused={other ? Boolean(focused[other]) : undefined}
            className="mb-1.5"
          />
        )}
        <p className="sr-only" aria-live="polite">
          {phaseLine(view, me, name)}
        </p>
      </header>

      {/* Stream (backed by the asker's equipped board paper!) */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {hasBoardPaper && (
          <>
            <div aria-hidden className={cn('pointer-events-none absolute inset-0', `paper-swatch-${askerPaper}`)} />
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-paper/30 dark:bg-paper/35" />
          </>
        )}
        <div
          ref={listRef}
          onScroll={() => {
            const el = listRef.current;
            if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }}
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain"
          aria-live="polite"
        >
          <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-end gap-2.5 px-3 py-4">
            {joinBanner && (
              <p className="mx-auto animate-press-in rounded-full border-2 border-ink bg-kelly px-3 py-1 text-center text-xs font-extrabold text-on-kelly shadow-print-sm">
                {joinBanner}
              </p>
            )}
            {peerOfflineLong && other && !done && (
              <div className="mx-auto flex w-full max-w-sm items-center justify-between gap-2 rounded-xl border-2 border-ink bg-sun/25 px-3 py-2 text-xs font-bold shadow-print-sm">
                <span>{them} has been offline over a minute.</span>
                <button
                  type="button"
                  onClick={() => (onNoContest ? onNoContest() : void run('finish', { noContest: true }))}
                  className="btn-press h-7 shrink-0 bg-sun px-2.5 text-xs text-on-sun [--press:2px]"
                >
                  End as no-contest
                </button>
              </div>
            )}
            {!other ? (
              <LobbyStage view={view} me={me} ink={inks[me]} looks={myLooks} act={act} onLeave={onLeave} />
            ) : (
              items.map((it) => <StreamItem key={it.key} item={it} me={me} asker={asker} inks={inks} name={name} />)
            )}
            {done && <EndCard view={view} me={me} name={name} />}
          </div>
        </div>

        {/* Center-screen focused 3D dice showdown when a toss completes */}
        <AnimatePresence>
          {activeShowdown && other && (
            <DiceShowdown
              key={activeShowdown.idx}
              data={activeShowdown}
              me={me}
              other={other}
              them={them}
              inks={inks}
              chooser={duel.chooser}
              onDone={dismissShowdown}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Dock: whatever this moment needs, under the thumb and over the keyboard */}
      <div className={cn('shrink-0 border-t-2 border-ink bg-paper', keyboardOpen ? 'pb-1.5' : 'pb-[max(env(safe-area-inset-bottom),0.6rem)]')}>
        <div className="mx-auto w-full max-w-2xl px-3 pt-2.5">
          {done ? (
            <NextDock view={view} me={me} them={them} theyHere={Boolean(other && here[other])} onVote={(v) => run('next', { vote: v })} />
          ) : !other ? (
            <WaitLine text="Waiting for someone to sit down" />
          ) : activeShowdown ? (
            <WaitLine text={activeShowdown.final ? 'Settling the toss…' : `Toss ${activeShowdown.n} landing…`} />
          ) : duel.phase === 'decide' ? (
            <>
              <MethodSwitch duel={duel} me={me} other={other} them={them} onPick={(m) => void run('method', { method: m })} />
              {bothAgree ? (
                <AgreeDock duel={duel} me={me} other={other} them={them} inks={inks} onPick={(who) => run('agree', { asker: who })} />
              ) : (
                <DiceDock duel={duel} me={me} other={other} them={them} inks={inks} theyShake={Boolean(shaking[other])} setShaking={setShaking} onThrow={() => run('roll')} />
              )}
            </>
          ) : duel.phase === 'pick' ? (
            chooser === me ? <SecretComposer them={them} onSend={(s) => run('secret', { secret: s })} /> : <WaitLine text={`${them} is hiding a secret`} />
          ) : asker === me ? (
            <AskComposer them={them} used={used} waiting={pending >= 0} out={used >= ASK_BUDGET} keyboardOpen={keyboardOpen} onSend={(text, guess) => run('question', { text, guess })} onGiveUp={() => void run('finish')} />
          ) : pending >= 0 ? (
            <AnswerDock key={pending} index={pending} q={log[pending]} them={them} onAnswer={(a, note) => run('answer', { index: pending, answer: a, note })} />
          ) : (
            <WaitLine text={`${them} is thinking up question ${used + 1}`} secret={view.iWrote} />
          )}
        </div>
      </div>
    </div>
  );
}

/* ── who's who ────────────────────────────────────────────────────────── */

type Role = 'asks' | 'answers' | null;
const roleOf = (duel: DuelState, p: string): Role => (duel.asker === p ? 'asks' : duel.chooser === p ? 'answers' : null);

function Seat({
  uid,
  name,
  you,
  looks,
  ink,
  role,
  here,
  focused = true,
  turn,
  wins,
  shaking,
  right,
}: {
  uid: string;
  name: string;
  you?: boolean;
  looks: PlayerLooks | null;
  ink: DieInk;
  role: Role;
  here: boolean;
  focused?: boolean;
  turn: boolean;
  wins: number | null;
  shaking: boolean;
  right?: boolean;
}) {
  const tag = role === 'asks' ? 'Asks' : role === 'answers' ? 'Hides it' : shaking ? 'Shaking…' : here ? (focused ? (you ? 'You' : 'At the table') : 'Tabbed out') : 'Away';
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', right && 'flex-row-reverse text-right')}>
      <span className={cn('relative shrink-0 rounded-full', turn && 'seat-turn')} style={{ '--ring': ink.die } as CSSProperties}>
        <span className="block rounded-full p-[3px]" style={{ background: ink.die }}>
          <ProfileFrame uid={uid} name={name} frame={looks?.frame} colors={looks?.frameColors} size={42} online={here} />
        </span>
        {role && (
          <span
            className="absolute -bottom-1 grid h-5 w-5 place-items-center rounded-full border-2 border-ink text-[0.7rem] font-black"
            style={{ background: ink.die, color: ink.pip, [right ? 'left' : 'right']: -4 } as CSSProperties}
            aria-hidden
          >
            {role === 'asks' ? '?' : <Lock className="h-2.5 w-2.5" />}
          </span>
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-display text-[1.02rem] font-extrabold leading-tight">
          <NameInk ink={looks?.ink}>{name}</NameInk>
        </span>
        <span className={cn('mt-0.5 flex items-center gap-1.5 text-[0.7rem] font-bold leading-none', right && 'justify-end')}>
          {wins !== null ? (
            <span className={cn('flex gap-1', right && 'flex-row-reverse')} aria-label={`${wins} of ${DUEL_WINS} rounds`}>
              {Array.from({ length: DUEL_WINS }, (_, i) => (
                <span key={`${i}-${i < wins}`} className={cn('h-2.5 w-2.5 rounded-full border-2 border-ink', i < wins && 'animate-stamp-in')} style={i < wins ? { background: ink.die } : undefined} />
              ))}
            </span>
          ) : null}
          <span className={cn(turn ? 'text-ink' : 'text-ink-soft')}>{turn ? (role === 'asks' ? 'Asking' : role === 'answers' ? (you ? 'Your call' : 'Answering') : tag) : tag}</span>
        </span>
      </span>
    </div>
  );
}

function EmptySeat() {
  return (
    <div className="flex min-w-0 flex-row-reverse items-center gap-2.5 text-right">
      <span className="seat-empty grid h-12 w-12 shrink-0 place-items-center rounded-full border-2 border-dashed border-ink/50 font-display text-xl font-black text-ink-soft">?</span>
      <span className="min-w-0">
        <span className="block truncate font-display text-[1.02rem] font-extrabold leading-tight text-ink-soft">Empty seat</span>
        <span className="text-[0.7rem] font-bold text-ink-soft">Waiting</span>
      </span>
    </div>
  );
}

/** Between the seats: the toss score while deciding, a lock while the secret goes in, then the question dial. */
function Center({ view, duel, used, solved, inks, me, other }: { view: PlayView; duel: DuelState; used: number; solved: boolean; inks: Record<string, DieInk>; me: string; other: string | null }) {
  if (duel.phase === 'play' || (view.status === 'done' && duel.asker)) return <Dial used={used} solved={solved} ink={duel.asker ? inks[duel.asker] : undefined} />;
  if (duel.phase === 'pick')
    return (
      <span className="grid h-[4.6rem] w-[4.6rem] place-items-center rounded-full border-2 border-ink bg-card text-ink shadow-print-sm">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-sun/25 text-[hsl(var(--sun-text))]">
          <Lock className="h-6 w-6 animate-pulse" />
        </span>
      </span>
    );
  return (
    <span className="grid h-[4.6rem] w-[4.6rem] -rotate-6 place-items-center rounded-full border-2 border-ink bg-sun text-on-sun shadow-print-sm">
      {other && duel.rolls.length ? (
        <span className="numeral text-2xl font-black leading-none">
          {duel.wins[me] ?? 0}
          <span className="mx-0.5 opacity-60">–</span>
          {duel.wins[other] ?? 0}
        </span>
      ) : (
        <span className="font-display text-2xl font-black italic leading-none">vs</span>
      )}
    </span>
  );
}

/** Twenty-one ticks around the count of questions left. They burn down as they're asked. */
function Dial({ used, solved, ink }: { used: number; solved: boolean; ink?: DieInk }) {
  const left = ASK_BUDGET - used;
  const r = 32;
  const c = 2 * Math.PI * r;
  const seg = c / ASK_BUDGET;
  const low = !solved && left <= 5;
  return (
    <span className="relative grid h-[4.6rem] w-[4.6rem] place-items-center" role="img" aria-label={solved ? 'Solved' : `${left} questions left`}>
      <svg viewBox="0 0 76 76" className="absolute inset-0 h-full w-full -rotate-90">
        <circle cx="38" cy="38" r={r + 4} fill="hsl(var(--card))" stroke="hsl(var(--ink))" strokeWidth="2" />
        {Array.from({ length: ASK_BUDGET }, (_, i) => (
          <circle
            key={i}
            cx="38"
            cy="38"
            r={r}
            fill="none"
            strokeWidth="6"
            strokeDasharray={`${seg - 2.2} ${c - seg + 2.2}`}
            strokeDashoffset={-i * seg}
            className="transition-[stroke] duration-500"
            stroke={i < used ? 'hsl(var(--ink) / 0.12)' : solved ? 'hsl(var(--kelly))' : low ? 'hsl(var(--tomato))' : (ink?.die ?? 'hsl(var(--cobalt))')}
          />
        ))}
      </svg>
      <span className="relative flex flex-col items-center leading-none">
        {solved ? (
          <Check className="h-7 w-7 animate-stamp-in text-kelly-text" />
        ) : (
          <>
            <span key={left} className={cn('numeral animate-stamp-in text-[1.6rem] font-black', low && 'text-tomato-text')}>
              {left}
            </span>
            <span className="mt-0.5 text-[0.55rem] font-black uppercase tracking-wide text-ink-soft">left</span>
          </>
        )}
      </span>
    </span>
  );
}

function LeftPill({ left, solved, compact }: { left: number; solved: boolean; compact?: boolean }) {
  return (
    <span className={cn('flex shrink-0 items-baseline gap-1 rounded-full border-2 border-ink', compact ? 'px-2 py-0.5' : 'px-2.5 py-0.5', solved ? 'bg-kelly text-on-kelly' : left <= 5 ? 'bg-tomato text-on-tomato' : 'bg-card')}>
      <span key={left} className={cn('numeral animate-stamp-in font-black leading-none', compact ? 'text-sm' : 'text-base')}>
        {left}
      </span>
      <span className={cn('font-bold', compact ? 'text-[0.6rem]' : 'text-[0.65rem]')}>left</span>
    </span>
  );
}

function phaseLine(view: PlayView, me: string, name: (p: string | null) => string) {
  const d = view.duel as DuelState;
  if (view.status === 'done') return 'Round over';
  if (view.players.length < 2) return 'Waiting for a friend';
  if (d.phase === 'decide') {
    const agree = view.players.every((p) => d.method[p] === 'agree');
    return agree ? `Agree on who asks, try ${d.agree.round}` : `Dice off, first to ${DUEL_WINS}`;
  }
  if (d.phase === 'pick') return d.chooser === me ? 'You pick the secret' : `${name(d.chooser)} picks the secret`;
  return d.asker === me ? 'You ask, they answer' : 'They ask, you answer';
}

/* ── the stream ───────────────────────────────────────────────────────── */

type Roll = [number, number];
type Item =
  | { key: string; kind: 'note'; text: ReactNode }
  | { key: string; kind: 'round'; n: number; a: string; b: string; ra: Roll; rb: Roll; winner: string | null; score: [number, number]; quip: string; final: boolean }
  | { key: string; kind: 'clash'; n: number; picks: Record<string, string>; quip: string }
  | { key: string; kind: 'decided'; asker: string; chooser: string; how: 'dice' | 'agree' | 'swap' | 'keep'; tries?: number; score?: [number, number] }
  | { key: string; kind: 'q'; n: number; q: OpenQ };

const sum = (r: Roll) => r[0] + r[1];
function rollCallout(r: Roll): string | null {
  const s = sum(r);
  if (s === 12) return 'Boxcars!';
  if (s === 2) return 'Snake eyes!';
  if (r[0] === r[1]) return `Double ${r[0]}s!`;
  if (s === 11) return 'High 11!';
  return null;
}
function quipFor(hi: number, lo: number, i: number, decider: boolean) {
  if (hi - lo === 1) return 'By a hair.';
  if (hi - lo >= 6) return 'Flattened.';
  if (decider) return 'Took the decider.';
  return ['Clean throw.', 'No contest.', 'Solid.', 'The dice have spoken.'][i % 4];
}
const CLASH = ['No match. Again!', 'Still split.', 'Stubborn, the pair of you.', 'This could take all night.', 'The dice are right there…'];

function buildStream(view: PlayView, me: string, name: (p: string | null) => string): Item[] {
  const d = view.duel as DuelState;
  const out: Item[] = [];
  const host = view.createdBy;
  const round = view.round ?? 1;
  const [a, b] = view.players;
  if (round > 1) {
    out.push({ key: 'r-open', kind: 'note', text: `Round ${round}. Same table, new secret.` });
    if (!d.carried) out.push({ key: 'r-split', kind: 'note', text: 'You split on swapping, so the dice decide.' });
  } else {
    out.push({ key: 'open', kind: 'note', text: host === me ? 'You opened the table.' : `${name(host)} opened the table.` });
    if (b) out.push({ key: 'sat', kind: 'note', text: b === me ? 'You sat down. Let’s settle who asks.' : `${name(b)} sat down. Let’s settle who asks.` });
  }
  // Show the throws from my side: me on the left.
  const L = view.players.includes(me) ? me : a;
  const R = L === a ? b : a;
  const done = d.rolls.filter((r) => Object.keys(r).length === 2);
  const score: Record<string, number> = {};
  done.forEach((r, i) => {
    const sl = sum(r[L]);
    const sr = sum(r[R]);
    const w = sl === sr ? null : sl > sr ? L : R;
    if (w) score[w] = (score[w] ?? 0) + 1;
    const decider = (score[L] ?? 0) === DUEL_WINS - 1 && (score[R] ?? 0) === DUEL_WINS - 1;
    const final = Boolean(w && (score[w] ?? 0) >= DUEL_WINS);
    out.push({
      key: `r${i}`,
      kind: 'round',
      n: i + 1,
      a: L,
      b: R,
      ra: r[L],
      rb: r[R],
      winner: w,
      score: [score[L] ?? 0, score[R] ?? 0],
      quip: !w ? `Dead heat at ${sl}. Throw again!` : decider && !final ? 'All square. Next one takes it.' : quipFor(Math.max(sl, sr), Math.min(sl, sr), i, final && i > 1),
      final,
    });
  });
  if (d.agree.round > 1 && d.agree.last) {
    const t = d.agree.round - 1;
    out.push({ key: `ag${t}`, kind: 'clash', n: t, picks: d.agree.last, quip: CLASH[Math.min(t - 1, CLASH.length - 1)] });
  }
  if (d.chooser && d.asker) {
    out.push({
      key: 'decided',
      kind: 'decided',
      asker: d.asker,
      chooser: d.chooser,
      how: d.carried ?? (d.decidedBy === 'agree' ? 'agree' : 'dice'),
      tries: d.agree.round,
      score: [score[L] ?? 0, score[R] ?? 0],
    });
  }
  if (d.phase === 'play' || view.status === 'done') {
    if (d.asker && d.chooser) out.push({ key: 'secret', kind: 'note', text: d.asker === me ? `The secret’s hidden. ${ASK_BUDGET} questions. Go.` : `Secret locked. ${name(d.asker)} has ${ASK_BUDGET} questions to find it.` });
    const log = d.asker ? (view.qa[d.asker] ?? []) : [];
    log.forEach((q, i) => out.push({ key: `q${i}`, kind: 'q', n: i + 1, q }));
  }
  return out;
}

function StreamItem({ item, me, asker, inks, name }: { item: Item; me: string; asker: string | null; inks: Record<string, DieInk>; name: (p: string | null) => string }) {
  if (item.kind === 'note') return <p className="mx-auto max-w-[92%] animate-press-in px-3 py-0.5 text-center text-[0.8rem] font-semibold text-ink-soft">{item.text}</p>;
  if (item.kind === 'round') return <RoundCard item={item} inks={inks} name={name} />;
  if (item.kind === 'clash') return <ClashCard item={item} me={me} inks={inks} name={name} />;
  if (item.kind === 'decided') return <DecidedCard item={item} me={me} inks={inks} name={name} />;

  const iAsk = asker === me;
  const { q, n } = item;
  const tone = q.a ? OPEN_ANSWER_TONE[q.a] : null;
  const askInk = asker ? inks[asker] : undefined;
  const guessTone = q.a === 'got' ? 'correct' : q.a === 'miss' || q.a === 'no' ? 'wrong' : q.a ? 'other' : 'pending';
  const guessBorderCls =
    guessTone === 'correct'
      ? 'border-kelly bg-kelly/10 dark:bg-kelly/15'
      : guessTone === 'wrong'
        ? 'border-tomato bg-tomato/10 dark:bg-tomato/15'
        : guessTone === 'other'
          ? 'border-sun bg-sun/15'
          : 'border-ink/70 bg-paper/85 dark:bg-card/85';
  const guessStampText =
    q.a === 'got'
      ? 'CORRECT!'
      : q.a === 'miss' || q.a === 'no'
        ? 'WRONG'
        : q.a
          ? OPEN_ANSWER_LABEL[q.a]
          : '';
  const guessStampCls =
    q.a === 'got'
      ? 'bg-kelly text-on-kelly'
      : q.a === 'miss' || q.a === 'no'
        ? 'bg-tomato text-on-tomato'
        : tone
          ? TONE_CLS[tone]
          : 'bg-sun text-on-sun';

  if (q.guess) {
    return (
      <div className={cn('flex flex-col gap-1', q.a && 'mb-4')}>
        <div className={cn('flex min-w-0 animate-press-in items-start gap-1.5', iAsk ? 'flex-row-reverse' : '')}>
          <span className="numeral mt-2 grid h-5 min-w-5 shrink-0 place-items-center rounded-full border-[1.5px] border-ink/30 bg-card/85 px-1 text-[0.62rem] font-black text-ink-soft backdrop-blur-[2px]">{n}</span>
          <div className={cn('relative min-w-[8rem] max-w-[min(82%,22rem)] rounded-2xl border-[2.5px] border-dashed px-4 pt-2.5 text-ink [overflow-wrap:anywhere]', q.a ? 'pb-6' : 'pb-3', guessBorderCls)}>
            <span className="mb-1 inline-flex items-center gap-1 rounded-full border border-ink/25 bg-card/90 px-2 py-0.5 text-[0.62rem] font-black uppercase tracking-wider text-ink-soft">
              <Target className="h-3 w-3 text-pink" /> Guess
            </span>
            <span className="block whitespace-pre-wrap break-words font-display text-xl font-black leading-tight">{q.q}</span>
            {q.a && (
              <span
                className={cn(
                  'pointer-events-none absolute -bottom-3 z-10 inline-flex whitespace-nowrap guess-ink items-center gap-1 rounded-lg border-2 border-ink px-2.5 py-0.5 font-display text-sm font-black uppercase tracking-wide shadow-print-sm',
                  iAsk ? 'left-1 [--tilt:-5deg]' : 'right-1 [--tilt:5deg]',
                  guessStampCls
                )}
              >
                {q.a === 'got' && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
                {(q.a === 'miss' || q.a === 'no') && <X className="h-3.5 w-3.5" strokeWidth={3.5} />}
                <span>{guessStampText}</span>
              </span>
            )}
          </div>
        </div>
        {q.a ? (
          q.note ? (
            <div className={cn('mt-2 flex min-w-0 animate-press-in items-end gap-1.5', iAsk ? '' : 'flex-row-reverse')}>
              <span className="w-5 shrink-0" />
              <p className={cn('max-w-[min(82%,22rem)] whitespace-pre-wrap break-words rounded-xl border-2 border-ink/25 bg-card px-3 py-1.5 text-left text-[0.92rem] leading-snug shadow-sm [overflow-wrap:anywhere]', iAsk ? 'rounded-tl-sm' : 'rounded-tr-sm')}>
                {q.note}
              </p>
            </div>
          ) : null
        ) : (
          <div className={cn('flex px-6', iAsk ? '' : 'justify-end')}>
            <Dots />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className={cn('flex min-w-0 animate-press-in items-start gap-1.5', iAsk ? 'flex-row-reverse' : '')}>
        <span className="numeral mt-1.5 grid h-5 min-w-5 shrink-0 place-items-center rounded-full border-[1.5px] border-ink/30 bg-card/85 px-1 text-[0.62rem] font-black text-ink-soft backdrop-blur-[2px]">{n}</span>
        <div
          className={cn(
            'min-w-0 max-w-[min(82%,22rem)] whitespace-pre-wrap break-words rounded-2xl border-2 border-ink px-3.5 py-2.5 text-[0.98rem] leading-snug shadow-print-sm [overflow-wrap:anywhere]',
            iAsk ? 'rounded-br-md' : 'rounded-bl-md'
          )}
          style={askInk ? { background: askInk.die, color: askInk.pip } : undefined}
        >
          <span>{q.q}</span>
        </div>
      </div>
      {q.a && tone ? (
        <div className={cn('flex min-w-0 animate-press-in items-end gap-1.5', iAsk ? '' : 'flex-row-reverse')}>
          <span className="w-5 shrink-0" />
          <div className={cn('min-w-0 max-w-[min(82%,22rem)]', iAsk ? '' : 'text-right')}>
            <span className={cn('inline-block animate-stamp-in rounded-lg border-2 border-ink px-2.5 py-1 font-display text-base font-black shadow-print-sm', iAsk ? '-rotate-2' : 'rotate-2', TONE_CLS[tone])}>
              {OPEN_ANSWER_LABEL[q.a]}
            </span>
            {q.note && (
              <p className={cn('mt-1 max-w-full whitespace-pre-wrap break-words rounded-xl border-2 border-ink/25 bg-card px-3 py-1.5 text-left text-[0.92rem] leading-snug shadow-sm [overflow-wrap:anywhere]', iAsk ? 'rounded-tl-sm' : 'rounded-tr-sm')}>
                {q.note}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className={cn('flex px-6', iAsk ? '' : 'justify-end')}>
          <Dots />
        </div>
      )}
    </div>
  );
}

/** One round of the toss: both throws side by side, with per-player callouts anchored to the exact roller. */
function RoundCard({ item, inks, name }: { item: Extract<Item, { kind: 'round' }>; inks: Record<string, DieInk>; name: (p: string | null) => string }) {
  const leftCall = rollCallout(item.ra);
  const rightCall = rollCallout(item.rb);
  const half = (p: string, r: Roll, right?: boolean) => {
    const won = item.winner === p;
    const ink = inks[p];
    const callout = right ? rightCall : leftCall;
    return (
      <div className={cn('flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-2.5 py-2 sm:px-3', right ? 'items-end text-right' : 'items-start text-left', !won && item.winner && 'opacity-60')} style={won ? { background: ink?.die, color: ink?.pip } : undefined}>
        <div className={cn('flex items-center gap-2', right && 'flex-row-reverse')}>
          <span className="flex shrink-0 gap-1" aria-hidden>
            <FlatDie v={r[0]} ink={ink} />
            <FlatDie v={r[1]} ink={ink} />
          </span>
          <span className="min-w-0">
            <span className="numeral block text-2xl font-black leading-none">{sum(r)}</span>
            <span className="block truncate text-[0.68rem] font-bold">{name(p)}</span>
          </span>
        </div>
        {callout && (
          <span className={cn('mt-0.5 rounded-full border border-current/40 px-1.5 py-0.5 text-[0.62rem] font-black leading-none', won ? 'bg-black/15' : 'bg-paper-sunk text-ink')}>
            {callout}
          </span>
        )}
      </div>
    );
  };
  const statusLabel = item.winner ? `${name(item.winner)} won · ${item.quip}` : item.quip;
  return (
    <div className="mx-auto w-full max-w-sm animate-press-in" role="group" aria-label={`Round ${item.n}: ${name(item.a)} ${sum(item.ra)}, ${name(item.b)} ${sum(item.rb)}`}>
      <div className="mb-1 flex items-baseline justify-between gap-2 px-1 text-[0.7rem] font-black">
        <span className="shrink-0 rounded-full border border-ink/20 bg-card/85 px-2 py-0.5 text-ink-soft backdrop-blur-[2px]">Toss {item.n}</span>
        <span className={cn('truncate rounded-full bg-card/85 px-2 py-0.5 backdrop-blur-[2px]', item.winner ? 'text-ink' : 'text-tomato-text')}>{statusLabel}</span>
      </div>
      <div className={cn('relative flex overflow-hidden rounded-xl border-2 border-ink bg-card', item.final ? 'shadow-print' : 'shadow-print-sm')}>
        {half(item.a, item.ra)}
        <span className="numeral absolute left-1/2 top-1/2 z-10 grid h-8 min-w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-ink bg-paper px-1.5 text-xs font-black text-ink">
          {item.score[0]}–{item.score[1]}
        </span>
        {half(item.b, item.rb, true)}
      </div>
    </div>
  );
}

/**
 * Focused center-screen 3D dice resolution overlay.
 * Lifts the dice up from the bottom into screen center, highlights the counting
 * faces when landed, plays roll/result sound cues, and keeps turn callouts unmistakable.
 */
function DiceShowdown({
  data,
  me,
  other,
  them,
  inks,
  chooser,
  onDone,
}: {
  data: { idx: number; n: number; myRoll: Roll; theirRoll: Roll; myScore: number; theirScore: number; winner: string | null; final: boolean };
  me: string;
  other: string;
  them: string;
  inks: Record<string, DieInk>;
  chooser: string | null;
  onDone: () => void;
}) {
  const { playCue, triggerHaptic } = useSound();
  const reduced = useReducedMotion();
  const [settled, setSettled] = useState(Boolean(reduced));

  useEffect(() => {
    playCue({ kind: 'diceRoll' });
    triggerHaptic('medium');
    const settleAt = reduced ? 60 : 1180;
    const closeAt = reduced ? 1600 : 2850;
    const t1 = window.setTimeout(() => {
      setSettled(true);
      if (!data.winner) {
        playCue({ kind: 'diceTie' });
        triggerHaptic('medium');
      } else if (data.winner === me) {
        playCue({ kind: 'diceWin' });
        triggerHaptic('success');
      } else {
        playCue({ kind: 'diceLoss' });
        triggerHaptic('light');
      }
    }, settleAt);
    const t2 = window.setTimeout(onDone, closeAt);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [data.idx, data.winner, me, onDone, playCue, triggerHaptic, reduced]);

  const mySum = sum(data.myRoll);
  const theirSum = sum(data.theirRoll);
  const myCall = rollCallout(data.myRoll);
  const theirCall = rollCallout(data.theirRoll);
  const iWon = data.winner === me;
  const theyWon = data.winner === other;
  const tie = !data.winner;

  const verdict = !settled
    ? 'Rolling…'
    : tie
      ? `Dead heat at ${mySum} — Roll again!`
      : data.final
        ? chooser === me || iWon
          ? 'You win the toss — You hide the secret!'
          : `${them} wins — You’re asking!`
        : iWon
          ? `You take Toss ${data.n}!`
          : `${them} takes Toss ${data.n}!`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onDone}
      className="absolute inset-0 z-30 flex items-center justify-center bg-paper/75 p-4 backdrop-blur-[4px]"
      role="dialog"
      aria-live="assertive"
      aria-label={`Toss ${data.n} result`}
    >
      <motion.div
        initial={reduced ? { opacity: 0 } : { y: 120, scale: 0.84, opacity: 0 }}
        animate={reduced ? { opacity: 1 } : { y: 0, scale: 1, opacity: 1 }}
        exit={reduced ? { opacity: 0 } : { y: -32, scale: 0.92, opacity: 0 }}
        transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 360, damping: 28 }}
        className="w-full max-w-sm rounded-3xl border-2 border-ink bg-card p-4 text-center shadow-[0_10px_0_var(--shadow-ink)]"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-xs font-black text-on-sun">
            <Dices className="h-3.5 w-3.5" /> Toss {data.n}
          </span>
          <span className="numeral rounded-full border-2 border-ink bg-paper px-2.5 py-0.5 text-xs font-black text-ink">
            {data.myScore} – {data.theirScore}
          </span>
        </div>

        <div className="grid grid-cols-2 items-center gap-3 py-2">
          {[
            { id: me, label: 'You', roll: data.myRoll, total: mySum, call: myCall, won: iWon, dim: settled && theyWon },
            { id: other, label: them, roll: data.theirRoll, total: theirSum, call: theirCall, won: theyWon, dim: settled && iWon },
          ].map((side) => (
            <div
              key={side.id}
              className={cn(
                'flex flex-col items-center gap-2 rounded-2xl border-2 p-3 transition-all duration-300',
                side.won && settled ? 'scale-[1.03] border-sun bg-sun/20 shadow-print-sm' : 'border-ink/15 bg-paper/70',
                side.dim && 'opacity-55'
              )}
            >
              <DicePair
                roll={side.roll}
                throwId={data.n}
                ink={inks[side.id]}
                shaking={false}
                size={54}
                angle="stage"
                forceToss={!reduced}
                settled={settled}
                winner={settled && side.won}
                dim={side.dim}
                label={`${side.label} dice`}
              />
              <span className="truncate text-xs font-black text-ink">{side.label}</span>
              <span
                className={cn(
                  'numeral inline-flex min-w-[2.5rem] items-center justify-center rounded-xl border-2 border-ink px-2 py-0.5 text-xl font-black leading-none transition-all duration-200',
                  settled ? (side.won ? 'animate-stamp-in bg-sun text-on-sun' : 'bg-paper text-ink') : 'opacity-0'
                )}
              >
                {side.total}
              </span>
              <span className="h-5 text-[0.7rem] font-black text-ink">
                {settled && side.call ? (
                  <span className="inline-block animate-stamp-in rounded-full border border-ink bg-pink px-2 py-0.5 text-[0.65rem] text-on-pink">
                    {side.call}
                  </span>
                ) : null}
              </span>
            </div>
          ))}
        </div>

        <p
          className={cn(
            'mt-3 rounded-2xl border-2 border-ink px-3 py-2 font-display text-base font-black leading-snug',
            !settled ? 'bg-paper text-ink-soft' : tie ? 'bg-sun text-on-sun' : iWon ? 'bg-kelly text-on-kelly' : 'bg-cobalt text-on-cobalt'
          )}
        >
          {verdict}
        </p>
        <p className="mt-2 text-[0.7rem] font-bold text-ink-soft">Tap anywhere to continue</p>
      </motion.div>
    </motion.div>
  );
}

function FlatDie({ v, ink }: { v: number; ink?: DieInk }) {
  const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return (
    <span className="grid h-6 w-6 grid-cols-3 grid-rows-3 gap-px rounded-[5px] border-2 border-ink p-[2px]" style={{ background: ink?.die ?? 'hsl(var(--card))' }}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="rounded-full" style={PIPS[v]?.includes(i) ? { background: ink?.pip ?? 'hsl(var(--ink))' } : undefined} />
      ))}
    </span>
  );
}

/** A missed "who asks" vote: the two names collide, with a line that gets more pointed each time. */
function ClashCard({ item, me, inks, name }: { item: Extract<Item, { kind: 'clash' }>; me: string; inks: Record<string, DieInk>; name: (p: string | null) => string }) {
  const voters = Object.keys(item.picks).sort((x) => (x === me ? -1 : 1));
  return (
    <div className="mx-auto w-full max-w-sm animate-press-in text-center">
      <p className="mb-1 text-[0.7rem] font-black text-ink-soft">Try {item.n}</p>
      <div className="flex items-center justify-center gap-2">
        {voters.map((v, i) => (
          <span
            key={v}
            className={cn('max-w-[46%] truncate rounded-lg border-2 border-ink px-2.5 py-1 text-sm font-bold shadow-print-sm', i === 0 ? 'vote-l' : 'vote-r')}
            style={{ background: inks[v]?.die, color: inks[v]?.pip }}
          >
            {v === me ? 'You' : name(v)} <span aria-label="picked">→</span> {item.picks[v] === me ? 'you' : name(item.picks[v])}
          </span>
        ))}
      </div>
      <p className="mt-1.5 font-display text-base font-extrabold italic">{item.quip}</p>
    </div>
  );
}

function DecidedCard({ item, me, inks, name }: { item: Extract<Item, { kind: 'decided' }>; me: string; inks: Record<string, DieInk>; name: (p: string | null) => string }) {
  const ink = inks[item.chooser];
  const head =
    item.how === 'dice'
      ? item.chooser === me
        ? 'You win the toss!'
        : `${name(item.chooser)} wins the toss`
      : item.how === 'agree'
        ? (item.tries ?? 1) > 1
          ? `Settled on try ${item.tries}`
          : 'Settled first time'
        : item.how === 'swap'
          ? 'Roles swapped'
          : 'Same again';
  const Icon = item.how === 'dice' ? Dices : item.how === 'agree' ? Handshake : item.how === 'swap' ? ArrowLeftRight : RotateCcw;
  return (
    <div className="mx-auto my-1 w-full max-w-sm animate-[tile-boing_620ms_cubic-bezier(.3,1.5,.5,1)_both] overflow-hidden rounded-xl border-2 border-ink shadow-print" style={{ background: ink?.die, color: ink?.pip }}>
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid h-11 w-11 shrink-0 -rotate-6 place-items-center rounded-lg border-2 border-ink bg-paper text-ink">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-xl font-black leading-tight">{head}</p>
          <p className="text-sm font-semibold opacity-90">
            {item.chooser === me ? 'You hide the secret.' : `${name(item.chooser)} hides the secret.`} {item.asker === me ? 'You ask.' : `${name(item.asker)} asks.`}
          </p>
        </div>
      </div>
    </div>
  );
}

function Dots() {
  return (
    <span className="inline-flex gap-1 rounded-full border-2 border-ink/15 bg-card px-2.5 py-1.5" aria-label="Waiting for an answer">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-soft" style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </span>
  );
}

function WaitLine({ text, secret }: { text: string; secret?: string | null }) {
  return (
    <div className="flex min-h-12 items-center gap-2 pb-1">
      <Dots />
      <p className="min-w-0 flex-1 text-sm font-semibold">{text}</p>
      {secret && (
        <span className="flex max-w-[48%] items-center gap-1 truncate rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-xs font-bold text-on-sun" title="Your secret">
          <Lock className="h-3 w-3 shrink-0" />
          <span className="truncate">{secret}</span>
        </span>
      )}
    </div>
  );
}

/* ── before anyone sits down ──────────────────────────────────────────── */

const HOW = [
  { Icon: Dices, title: 'Toss for it', body: `Shake and throw. First to ${DUEL_WINS} hides the secret.` },
  { Icon: Lock, title: 'Hide anything', body: 'A person, a place, a thing.' },
  { Icon: HelpCircle, title: `${ASK_BUDGET} questions`, body: 'Yes, no, or somewhere between.' },
];

function HowStrip() {
  return (
    <ol className="grid grid-cols-3 gap-2">
      {HOW.map(({ Icon, title, body }, i) => (
        <li key={title} className="animate-press-in rounded-xl border-2 border-ink bg-card p-2.5 text-center" style={{ '--d': `${i * 80}ms` } as CSSProperties}>
          <span className={cn('mx-auto grid h-9 w-9 place-items-center rounded-full border-2 border-ink', ['bg-sun text-on-sun', 'bg-ink text-paper', 'bg-cobalt text-on-cobalt'][i])}>
            <Icon className="h-4 w-4" />
          </span>
          <p className="mt-1.5 font-display text-sm font-extrabold leading-tight">{title}</p>
          <p className="mt-0.5 text-[0.7rem] leading-snug text-ink-soft">{body}</p>
        </li>
      ))}
    </ol>
  );
}

function LobbyStage({ view, me, ink, looks, act, onLeave }: { view: PlayView; me: string; ink: DieInk; looks: PlayerLooks | null; act: Act; onLeave: () => void }) {
  const url = typeof window === 'undefined' ? `/play/${view.id}` : `${window.location.origin}/play/${view.id}`;
  return (
    <div className="mx-auto my-auto w-full max-w-md space-y-4 py-2">
      <div className="relative flex items-center justify-center gap-5 py-3">
        <span className="flex flex-col items-center gap-1.5">
          <span className="rounded-full p-1" style={{ background: ink.die }}>
            <ProfileFrame uid={me} name={view.names[me] ?? 'You'} frame={looks?.frame} colors={looks?.frameColors} size={72} online />
          </span>
          <span className="text-sm font-bold">You</span>
        </span>
        <span className="font-display text-3xl font-black italic text-ink-soft">vs</span>
        <span className="flex flex-col items-center gap-1.5">
          <span className="seat-empty grid h-[5rem] w-[5rem] place-items-center rounded-full border-[3px] border-dashed border-ink/50 font-display text-4xl font-black text-ink-soft">?</span>
          <span className="text-sm font-bold text-ink-soft">{view.invitee ? 'Invited' : 'Empty seat'}</span>
        </span>
      </div>
      <LobbyInviteBar
        code={view.id}
        url={url}
        isPrivate={!view.isPublic}
        canToggleVisibility={view.createdBy === me}
        onToggleVisibility={(nextPublic) => act('visibility', { isPublic: nextPublic })}
        initialInvitedUids={view.invitedUids ?? []}
        inviteTarget={{ kind: 'play', playId: view.id, gameTitle: 'Twenty-One (Anything)', url }}
      />
      <HowStrip />
      <button
        type="button"
        onClick={onLeave}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
      >
        <LogOut className="h-4 w-4" />
        Leave lobby
      </button>
    </div>
  );
}

/** Someone opened a link to a table with a free seat. */
function JoinStage({ view, act, onLeave }: { view: PlayView; act: Act; onLeave: () => void }) {
  const { playSound } = useSound();
  const host = view.names[view.createdBy] ?? 'A friend';
  const hostLooks = useLooks(view.createdBy);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const full = view.status !== 'open' || view.players.length >= 2;
  const sit = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('join');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t sit down');
      setBusy(false);
    }
  };
  return (
    <div className="fixed inset-x-0 z-10 flex flex-col bg-paper" style={{ top: 'var(--app-top, 0px)', height: 'var(--app-h, 100dvh)' }}>
      <header className="mx-auto flex h-12 w-full max-w-2xl shrink-0 items-center gap-2 px-2 pt-[max(env(safe-area-inset-top),0.35rem)]">
        <button type="button" onClick={onLeave} className="grid h-10 w-10 place-items-center rounded-md hover:bg-ink/[0.06]" aria-label="Leave">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <span className="masthead whitespace-nowrap py-1 pr-1 text-[clamp(1.05rem,5.6vw,1.5rem)] leading-tight sm:text-[1.7rem]">Anything</span>
        <InlineDock className="ml-auto" compact />
      </header>
      <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col [justify-content:safe_center] overflow-y-auto px-4 py-6">
        <div className="flex items-center justify-center gap-5">
          <span className="flex flex-col items-center gap-1.5">
            <ProfileFrame uid={view.createdBy} name={host} frame={hostLooks?.frame} colors={hostLooks?.frameColors} size={76} online />
            <span className="max-w-[8rem] truncate text-sm font-bold">
              <NameInk ink={hostLooks?.ink}>{host}</NameInk>
            </span>
          </span>
          <span className="font-display text-3xl font-black italic text-ink-soft">vs</span>
          <span className="flex flex-col items-center gap-1.5">
            <span className={cn('grid h-[5rem] w-[5rem] place-items-center rounded-full border-[3px] border-dashed font-display text-4xl font-black', full ? 'border-ink/30 text-ink-soft' : 'seat-empty border-pink text-pink')}>{full ? '×' : '?'}</span>
            <span className="text-sm font-bold">{full ? 'Taken' : 'You?'}</span>
          </span>
        </div>
        <h1 className="mt-5 text-center font-display text-[2rem] font-black leading-tight">{full ? 'This table is full' : `${host} saved you a seat`}</h1>
        <p className="mt-1 text-center text-ink-soft">{full ? 'Start your own from the front page.' : 'Twenty-one questions. Anything goes.'}</p>
        <div className="mt-5">
          <HowStrip />
        </div>
        {!full && (
          <button type="button" disabled={busy} onClick={() => void sit()} className="btn-press mt-6 h-14 w-full bg-pink text-lg text-on-pink [--press:4px]">
            <Armchair className="h-5 w-5" /> {busy ? 'Sitting down…' : 'Sit down'}
          </button>
        )}
        {err && <p className="mt-2 text-center text-sm text-tomato">{err}</p>}
      </div>
    </div>
  );
}

/* ── deciding ─────────────────────────────────────────────────────────── */

function MethodSwitch({ duel, me, other, them, onPick }: { duel: DuelState; me: string; other: string; them: string; onPick: (m: 'dice' | 'agree') => void }) {
  const { playSound } = useSound();
  const mine = duel.method[me] ?? 'dice';
  const theirs = duel.method[other] ?? 'dice';
  const opt = (m: 'dice' | 'agree', label: string, Icon: typeof Dices) => (
    <button
      type="button"
      role="radio"
      aria-checked={mine === m}
      onClick={() => {
        if (mine === m) return;
        playSound('click_pallo');
        onPick(m);
      }}
      className={cn('relative flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md text-sm font-bold transition-colors', mine === m ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink')}
    >
      <Icon className="h-4 w-4" /> {label}
      {theirs === m && (
        <span className="absolute -top-2 right-1.5 rounded-full border-2 border-ink bg-card px-1.5 text-[0.6rem] font-black leading-4 text-ink" title={`${them} voted this`}>
          {them.slice(0, 8)}
        </span>
      )}
    </button>
  );
  const nudge =
    mine === 'agree' && theirs !== 'agree'
      ? `Waiting for ${them} to pick agree too. You can still throw.`
      : theirs === 'agree' && mine !== 'agree'
        ? `${them} would rather talk it out. Tap We’ll agree to join them.`
        : mine === 'agree'
          ? 'Both name who asks. Match and it’s settled.'
          : `Hold to shake, let go to throw. First to ${DUEL_WINS} hides the secret.`;
  return (
    <div className="mb-2">
      <div role="radiogroup" aria-label="How to decide who asks" className="flex gap-1 rounded-lg border-2 border-ink bg-card p-1">
        {opt('dice', 'Dice it out', Dices)}
        {opt('agree', 'We’ll agree', Handshake)}
      </div>
      <p className="mt-1 text-center text-xs font-semibold text-ink-soft">{nudge}</p>
    </div>
  );
}

function DiceDock({
  duel,
  me,
  other,
  them,
  inks,
  theyShake,
  setShaking,
  onThrow,
}: {
  duel: DuelState;
  me: string;
  other: string;
  them: string;
  inks: Record<string, DieInk>;
  theyShake: boolean;
  setShaking: (on: boolean) => void;
  onThrow: () => Promise<string | null>;
}) {
  const { playCue, playSound, triggerHaptic } = useSound();
  const [holding, setHolding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const rattle = useRef<number | null>(null);

  const rolls = duel.rolls;
  const last = rolls[rolls.length - 1];
  const openRound = last && Object.keys(last).length < 2 ? last : null;
  const mineNow = openRound?.[me] ?? null;
  const shown = (p: string) => (openRound ? (openRound[p] ?? (rolls.length > 1 ? rolls[rolls.length - 2][p] : null)) : (last?.[p] ?? null));
  const throws = (p: string) => rolls.filter((r) => r[p]).length;
  const canThrow = !mineNow && !busy;
  const lastWinner = !openRound && last ? winnerOf(last, me, other) : null;

  const stopRattle = () => {
    if (rattle.current) window.clearInterval(rattle.current);
    rattle.current = null;
  };
  useEffect(() => stopRattle, []);

  const cancelShake = useCallback(() => {
    stopRattle();
    setHolding(false);
    setShaking(false);
  }, [setShaking]);

  // Cancel shaking cleanly if the window loses focus or hides (do NOT accidentally throw).
  useEffect(() => {
    if (!holding) return;
    const onVis = () => {
      if (document.visibilityState === 'hidden') cancelShake();
    };
    window.addEventListener('blur', cancelShake);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', cancelShake);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [holding, cancelShake]);

  const start = () => {
    if (!canThrow || holding) return;
    setErr(null);
    setHolding(true);
    setShaking(true);
    triggerHaptic('light');
    playCue({ kind: 'diceShake' });
    rattle.current = window.setInterval(() => {
      playCue({ kind: 'diceShake' });
      navigator.vibrate?.(12);
    }, 240);
  };
  const release = async () => {
    if (!holding) return;
    stopRattle();
    setHolding(false);
    setShaking(false);
    setBusy(true);
    playSound('ready');
    triggerHaptic('medium');
    const e = await onThrow();
    setBusy(false);
    if (e) setErr(e);
  };

  const wins = (p: string) => duel.wins[p] ?? 0;
  const pips = (p: string) => (
    <span className="flex gap-1" aria-label={`${wins(p)} of ${DUEL_WINS}`}>
      {Array.from({ length: DUEL_WINS }, (_, i) => (
        <span key={i} className={cn('h-2.5 w-2.5 rounded-full border-2 border-ink', i < wins(p) && 'animate-stamp-in')} style={i < wins(p) ? { background: inks[p]?.die } : undefined} />
      ))}
    </span>
  );

  return (
    <div className="select-none">
      <div className="grid grid-cols-2 items-end gap-2">
        {[me, other].map((p) => (
          <div key={p} className={cn('flex flex-col items-center gap-1 rounded-xl py-2 transition-colors', lastWinner === p && 'bg-sun/25')}>
            <DicePair
              roll={shown(p)}
              throwId={throws(p)}
              ink={inks[p]}
              shaking={p === me ? holding : theyShake}
              size={46}
              dim={p !== me && !shown(p) && !theyShake}
              label={p === me ? 'Your dice' : `${them}’s dice`}
            />
            <span className="flex items-center gap-2 text-xs font-bold">
              {p === me ? 'You' : them} {pips(p)}
            </span>
            <span className="h-4 text-[0.7rem] font-semibold text-ink-soft">
              {p === me
                ? mineNow
                  ? `${mineNow[0] + mineNow[1]}, waiting for ${them}`
                  : ''
                : theyShake
                  ? 'shaking…'
                  : openRound?.[p]
                    ? 'thrown, your turn'
                    : ''}
            </span>
          </div>
        ))}
      </div>
      <button
        type="button"
        disabled={!canThrow}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          start();
        }}
        onPointerUp={() => void release()}
        onPointerCancel={() => cancelShake()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            start();
          }
        }}
        onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && void release()}
        onContextMenu={(e) => e.preventDefault()}
        className={cn(
          'btn-press relative mt-1 h-14 w-full touch-none overflow-hidden text-base [--press:4px] [-webkit-touch-callout:none]',
          holding ? 'translate-y-[3px] !shadow-none' : ''
        )}
        style={{ background: inks[me]?.die, color: inks[me]?.pip }}
      >
        <Dices className={cn('h-5 w-5', holding && 'animate-spin')} />
        {busy ? 'Throwing…' : mineNow ? `Waiting for ${them}` : holding ? 'Let go to throw' : 'Hold to shake'}
      </button>
      {err && <p className="mt-1 text-center text-sm text-tomato">{err}</p>}
    </div>
  );
}

function winnerOf(r: Record<string, [number, number]>, a: string, b: string) {
  if (!r[a] || !r[b]) return null;
  const sa = r[a][0] + r[a][1];
  const sb = r[b][0] + r[b][1];
  return sa === sb ? null : sa > sb ? a : b;
}

function AgreeDock({
  duel,
  me,
  other,
  them,
  inks,
  onPick,
}: {
  duel: DuelState;
  me: string;
  other: string;
  them: string;
  inks: Record<string, DieInk>;
  onPick: (who: string) => Promise<string | null>;
}) {
  const { playCue, playSound, triggerHaptic } = useSound();
  const mine = duel.agree.picks[me];
  const theirsIn = Boolean(duel.agree.picks[other]);
  const last = duel.agree.last;
  const [err, setErr] = useState<string | null>(null);
  // A miss replays: both cards shake once when a new try starts.
  const [miss, setMiss] = useState(false);
  const round = duel.agree.round;
  const seenRound = useRef(round);
  useEffect(() => {
    if (round > seenRound.current) {
      void Promise.resolve().then(() => setMiss(true));
      playSound('cancel');
      triggerHaptic('medium');
      const t = window.setTimeout(() => setMiss(false), 700);
      seenRound.current = round;
      return () => window.clearTimeout(t);
    }
    seenRound.current = round;
  }, [round, playSound, triggerHaptic]);

  const card = (who: string) => {
    const on = mine === who;
    const lastMine = last?.[me] === who;
    const lastTheirs = last?.[other] === who;
    return (
      <button
        key={who}
        type="button"
        disabled={Boolean(mine)}
        onClick={async () => {
          playSound('pop_tap');
          const e = await onPick(who);
          if (e) setErr(e);
        }}
        className={cn(
          'relative flex flex-col items-center gap-1.5 rounded-xl border-2 border-ink p-3 transition-[transform,box-shadow] duration-200',
          on ? '-translate-y-1 shadow-print' : 'bg-card hover:-translate-y-0.5 disabled:opacity-60',
          miss && 'animate-[row-shake_500ms_ease-in-out]'
        )}
        style={on ? { background: inks[who]?.die, color: inks[who]?.pip } : undefined}
      >
        <ProfileFrame uid={who} name={who === me ? 'You' : them} size={40} />
        <span className="font-display text-lg font-extrabold leading-none">{who === me ? 'I ask' : `${them} asks`}</span>
        {(lastMine || lastTheirs) && !mine && (
          <span className="text-[0.65rem] font-semibold text-ink-soft">
            Last try: {lastMine && lastTheirs ? 'both of you' : lastMine ? 'you' : them}
          </span>
        )}
        {on && <Check className="absolute right-2 top-2 h-4 w-4 animate-stamp-in" />}
      </button>
    );
  };

  return (
    <div>
      <p className="mb-2 text-center text-sm font-semibold">
        Who asks? <span className="text-ink-soft">Pick the same one to settle it.</span>
      </p>
      <div className="grid grid-cols-2 gap-3">{[me, other].map(card)}</div>
      <p className="mt-2 h-5 text-center text-xs font-semibold text-ink-soft" aria-live="polite">
        {mine ? (theirsIn ? 'Revealing…' : `Locked in. Waiting for ${them}.`) : theirsIn ? `${them} has picked.` : `Try ${round}`}
      </p>
      {err && <p className="text-center text-sm text-tomato">{err}</p>}
    </div>
  );
}

/* ── composers ────────────────────────────────────────────────────────── */

const fieldCls = 'h-12 w-full min-w-0 rounded-full border-2 border-ink bg-card px-4 text-base outline-none focus-visible:border-cobalt';

function SecretComposer({ them, onSend }: { them: string; onSend: (s: string) => Promise<string | null> }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { playSound } = useSound();
  const send = async () => {
    const t = text.trim();
    if (t.length < 2 || busy) return;
    setBusy(true);
    playSound('ready');
    const e = await onSend(t);
    setBusy(false);
    if (e) setErr(e);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <p className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
        <Lock className="h-3.5 w-3.5 shrink-0" /> Hide something for {them} to find. <span className="text-ink-soft">Only you see it.</span>
      </p>
      <div className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value.slice(0, 40))} placeholder="A lighthouse, Beyoncé, Tuesdays…" aria-label="Your secret" className={fieldCls} autoComplete="off" enterKeyHint="send" />
        <button type="submit" onPointerDown={(e) => e.preventDefault()} disabled={busy || text.trim().length < 2} className="btn-press h-12 shrink-0 rounded-full bg-sun px-4 text-on-sun [--press:3px]">
          <Lock className="h-4 w-4" /> Hide it
        </button>
      </div>
      {err && <p className="mt-1 text-sm text-tomato">{err}</p>}
    </form>
  );
}

/**
 * Ask a question. The "?" isn't in the box: it's drawn right after what you type,
 * so the caret is always yours. A tap on Guess turns the box into a guess.
 */
function AskComposer({
  them,
  used,
  waiting,
  out,
  keyboardOpen,
  onSend,
  onGiveUp,
}: {
  them: string;
  used: number;
  waiting: boolean;
  out: boolean;
  keyboardOpen?: boolean;
  onSend: (text: string, guess: boolean) => Promise<string | null>;
  onGiveUp: () => void;
}) {
  const { playSound } = useSound();
  const [body, setBody] = useState('');
  const [guess, setGuess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const measure = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const m = measure.current;
    const el = ref.current;
    if (!m || !el) return;
    setOverflow(m.offsetWidth > el.clientWidth - 48);
  }, [body]);

  const clean = body.trim().replace(/\?+$/, '');
  const tooLong = guess && clean.length > 60;
  const send = async () => {
    if (clean.length < 2 || busy || waiting || tooLong || confirmQuit) return;
    setBusy(true);
    setErr(null);
    playSound('pop_tap');
    const e = await onSend(guess ? clean : `${clean}?`, guess);
    setBusy(false);
    if (e) setErr(e);
    else {
      setBody('');
      setGuess(false);
    }
  };

  if (out) return <WaitLine text={`That was your last question. Waiting for ${them}.`} />;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      {confirmQuit ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border-2 border-ink bg-paper-sunk p-1.5 text-sm font-bold" role="group" aria-label="End this round">
          <button type="button" onClick={() => setConfirmQuit(false)} className="btn-press min-h-11 flex-1 bg-card px-2 [--press:2px]">
            Keep playing
          </button>
          <button type="button" onClick={() => { setConfirmQuit(false); onGiveUp(); }} className="btn-press min-h-11 flex-1 bg-tomato px-2 text-on-tomato [--press:2px]">
            <Flag className="h-4 w-4" /> End round
          </button>
        </div>
      ) : (
        <div className="mb-1 flex items-center justify-between gap-2 text-xs font-bold">
          <span className="min-w-0 text-ink-soft [overflow-wrap:anywhere]" aria-live="polite">
            {tooLong ? 'Shorten your guess to 60 characters.' : waiting ? 'Waiting for an answer…' : guess ? 'A guess uses one question.' : `Question ${used + 1}`}
          </span>
          <button type="button" disabled={busy} onClick={() => setConfirmQuit(true)}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-ink-soft hover:bg-tomato/10 hover:text-ink">
            <Flag className="h-3.5 w-3.5" /> Give up
          </button>
        </div>
      )}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => {
            playSound('click_pallo');
            setConfirmQuit(false);
            setGuess((g) => !g);
            ref.current?.focus();
          }}
          aria-pressed={guess}
          className={cn('flex h-12 shrink-0 items-center gap-1 rounded-full border-2 border-ink px-3 text-sm font-black transition-colors', guess ? 'bg-sun text-on-sun' : 'bg-card hover:bg-sun/30')}
        >
          {guess ? <X className="h-4 w-4" /> : <Target className="h-4 w-4" />}
          {guess ? 'Ask' : 'Guess'}
        </button>
        <div className="relative min-w-0 flex-1">
          <input
            ref={ref}
            value={body}
            onChange={(e) => setBody(e.target.value.replace(/^\s+/, '').replace(/\?+$/, '').slice(0, guess ? 60 : 139))}
            placeholder={guess ? 'Your guess' : 'Is it alive'}
            aria-label={guess ? 'Your guess' : 'Your question'}
            className={cn(fieldCls, guess ? 'border-dashed bg-sun/20 font-display font-bold' : 'pr-10')}
            autoComplete="off"
            enterKeyHint="send"
          />
          {/* The question mark, drawn after the text */}
          {!guess && (
            <span aria-hidden className="pointer-events-none absolute inset-y-0 left-[18px] right-10 flex items-center overflow-hidden whitespace-pre text-base">
              <span ref={measure} className="invisible">
                {body || 'Is it alive'}
              </span>
              {!overflow && <span className={cn('font-black', body ? 'text-cobalt' : 'text-ink-soft/60')}>?</span>}
            </span>
          )}
          {!guess && overflow && <span aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-base font-black text-cobalt">?</span>}
        </div>
        <button
          type="submit"
          onPointerDown={(e) => e.preventDefault()}
          disabled={busy || waiting || clean.length < 2 || tooLong || confirmQuit}
          className={cn('btn-press h-12 w-12 shrink-0 rounded-full [--press:3px]', guess ? 'bg-sun text-on-sun' : 'bg-ink text-paper')}
          aria-label={guess ? 'Send guess' : 'Ask'}
        >
          {guess ? <Target className="h-5 w-5" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
      {err && <p className="mt-1 text-xs font-semibold text-tomato">{err}</p>}
    </form>
  );
}

/** Answer the question: three big buttons, the shades of Sometimes behind its arrow, and room to say more. */
function AnswerDock({ index, q, them, onAnswer }: { index: number; q: OpenQ; them: string; onAnswer: (a: OpenAnswer, note: string) => Promise<string | null> }) {
  const { playCue, playSound, triggerHaptic } = useSound();
  const [note, setNote] = useState('');
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState<OpenAnswer | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const answer = async (a: OpenAnswer) => {
    if (busy) return;
    setBusy(a);
    setErr(null);
    playSound(a === 'got' ? 'success_green' : 'pop_tap');
    triggerHaptic('light');
    const e = await onAnswer(a, note);
    if (e) {
      setErr(e);
      setBusy(null);
    }
  };
  const big = 'btn-press h-12 text-base [--press:3px]';
  return (
    <div>
      <div className={cn('mb-2 flex items-start gap-2 rounded-xl border-2 px-3 py-2', q.guess ? 'border-dashed border-ink bg-sun/25' : 'border-ink/15 bg-card')}>
        <span className="numeral mt-0.5 grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-ink px-1 text-[0.62rem] font-black text-paper">{index + 1}</span>
        <p className="min-w-0 flex-1 text-[0.95rem] leading-snug">
          {q.guess && (
            <span className="mb-0.5 flex items-center gap-1 text-xs font-black">
              <Target className="h-3.5 w-3.5" /> {them} is guessing
            </span>
          )}
          <span className={cn(q.guess ? 'font-display text-xl font-black' : 'font-semibold')}>{q.q}</span>
        </p>
      </div>
      {more && !q.guess && (
        <div className="mb-2 grid animate-press-in grid-cols-3 gap-1.5 sm:grid-cols-4" role="group" aria-label="More answers">
          {NUANCED_ANSWERS.map((o) => (
            <button
              key={o.id}
              type="button"
              disabled={Boolean(busy)}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => void answer(o.id)}
              className="h-10 rounded-full border-2 border-ink px-2 text-[0.82rem] font-bold transition-transform active:scale-95"
              style={{ background: `color-mix(in srgb, hsl(var(--kelly)) ${Math.round(o.lean * 100)}%, hsl(var(--tomato)))`, color: 'hsl(0 0% 100%)' }}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      <div className={cn('grid gap-2', q.guess ? 'grid-cols-2' : 'grid-cols-[1fr_1fr_1.35fr]')}>
        {q.guess
          ? GUESS_ANSWERS.map((o) => (
              <button key={o.id} type="button" disabled={Boolean(busy)} onPointerDown={(e) => e.preventDefault()} onClick={() => void answer(o.id)} className={cn(big, TONE_CLS[o.tone], 'h-14 text-lg')}>
                {o.id === 'got' ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />} {o.label}
              </button>
            ))
          : OPEN_ANSWERS.map((o) =>
              o.id === 'sometimes' ? (
                <div key={o.id} className="flex">
                  <button type="button" disabled={Boolean(busy)} onPointerDown={(e) => e.preventDefault()} onClick={() => void answer(o.id)} className={cn(big, TONE_CLS.mid, 'min-w-0 flex-1 rounded-r-none px-2')}>
                    {o.label}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => {
                      playSound('click_pallo');
                      setMore((m) => !m);
                    }}
                    aria-expanded={more}
                    aria-label="More answers"
                    className={cn(big, TONE_CLS.mid, '-ml-0.5 w-10 shrink-0 rounded-l-none px-0')}
                  >
                    <ChevronDown className={cn('h-4 w-4 transition-transform', more && 'rotate-180')} />
                  </button>
                </div>
              ) : (
                <button key={o.id} type="button" disabled={Boolean(busy)} onPointerDown={(e) => e.preventDefault()} onClick={() => void answer(o.id)} className={cn(big, TONE_CLS[o.tone])}>
                  {o.label}
                </button>
              )
            )}
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value.slice(0, 80))}
        placeholder={q.guess ? 'Say something (optional): so close!' : 'Add a hint (optional): only in winter'}
        aria-label="Add a note to your answer"
        className="mt-2 h-11 w-full rounded-full border-2 border-ink/40 bg-card px-4 text-base outline-none focus-visible:border-cobalt"
        autoComplete="off"
        enterKeyHint="done"
      />
      {err && <p className="mt-1 text-sm text-tomato">{err}</p>}
    </div>
  );
}

/* ── the end ──────────────────────────────────────────────────────────── */

function EndCard({ view, me, name }: { view: PlayView; me: string; name: (p: string | null) => string }) {
  const d = view.duel as DuelState;
  const fx = useFx();
  const { claim } = useRewards();
  const r = view.result;
  const fired = useRef(false);
  const asker = d.asker;
  const log = asker ? (view.qa[asker] ?? []) : [];
  const cracked = openSolved(log);
  const secret = asker ? (view.theirSecret?.[asker] ?? null) : null;
  const outcome = !r ? null : r.winner === 'draw' ? 'draw' : r.winner === me ? 'win' : 'loss';
  useEffect(() => {
    if (fired.current || !r || !outcome) return;
    fired.current = true;
    void fx
      .fire({ kind: 'game', recapKey: JSON.stringify([me, view.id]), outcome, mode: 'pvp', title: outcome === 'win' ? 'You win' : outcome === 'loss' ? `${name(r.winner as string)} wins` : 'No contest', detail: cracked ? `Cracked in ${log.length}` : 'The secret held' })
      .then(() => void claim({ source: 'play', id: view.id }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r]);
  const yes = log.filter((q) => q.a && OPEN_ANSWER_TONE[q.a] === 'yes').length;
  const no = log.filter((q) => q.a && OPEN_ANSWER_TONE[q.a] === 'no').length;
  const guesses = log.filter((q) => q.guess).length;

  return (
    <div className="mx-auto mt-3 w-full max-w-sm animate-[tile-boing_620ms_cubic-bezier(.3,1.5,.5,1)_both] overflow-hidden rounded-xl border-2 border-ink bg-card text-center shadow-print">
      <div className={cn('border-b-2 border-ink px-4 pb-3 pt-4', outcome === 'win' ? 'bg-kelly/15' : outcome === 'loss' ? 'bg-tomato/15' : 'bg-sun/20')}>
        {outcome && (
          <ResultStamp
            outcome={outcome}
            label={outcome === 'win' ? 'You win!' : outcome === 'loss' ? 'You lose' : 'No contest'}
            size="md"
          />
        )}
        <p className="mt-1.5 text-sm font-bold text-ink">
          {!asker ? 'The table closed before anyone asked.' : cracked ? `${name(asker)} cracked it in ${log.length}.` : d.quitter ? `${name(d.quitter)} walked away.` : `${name(asker)} ran out of questions.`}
        </p>
      </div>
      {secret && (
        <div className="px-4 pt-3">
          <p className="text-xs font-bold text-ink-soft">The secret was</p>
          <p className="font-display text-3xl font-black leading-tight [overflow-wrap:anywhere]">{secret}</p>
        </div>
      )}
      {asker && (
        <dl className="grid grid-cols-4 divide-x divide-ink/15 px-2 py-3">
          {[
            ['Asked', log.length],
            ['Yes', yes],
            ['No', no],
            ['Guesses', guesses],
          ].map(([k, v]) => (
            <div key={k as string}>
              <dd className="numeral text-xl font-black leading-none">{v}</dd>
              <dt className="mt-0.5 text-[0.65rem] font-bold text-ink-soft">{k}</dt>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/**
 * After the round the table suggests a swap. Both say yes or no (or go home):
 * both swap, they swap; both keep, same asker; split, back to the dice.
 */
function NextDock({ view, me, them, theyHere, onVote }: { view: PlayView; me: string; them: string; theyHere: boolean; onVote: (v: 'swap' | 'keep') => Promise<string | null> }) {
  const router = useRouter();
  const { playSound } = useSound();
  const d = view.duel as DuelState;
  const other = view.players.find((p) => p !== me) ?? null;
  const votes = view.next?.votes ?? {};
  const mine = votes[me];
  const theirs = other ? votes[other] : undefined;
  const outcome = view.next?.outcome;
  const [err, setErr] = useState<string | null>(null);
  const iAsked = d.asker === me;

  // Older rounds made before the vote existed.
  if (view.rematchId && !outcome)
    return (
      <button type="button" onClick={() => router.push(`/play/${view.rematchId}`)} className="btn-press mb-1 h-12 w-full bg-cobalt text-on-cobalt [--press:4px]">
        <RotateCcw className="h-4 w-4" /> Open the next round
      </button>
    );

  if (outcome)
    return (
      <div className="flex min-h-12 animate-press-in items-center justify-center gap-2 pb-1 text-center font-display text-lg font-black">
        {outcome === 'swap' ? <ArrowLeftRight className="h-5 w-5" /> : outcome === 'keep' ? <RotateCcw className="h-5 w-5" /> : <Dices className="h-5 w-5 animate-spin" />}
        {outcome === 'swap' ? 'Swapping seats…' : outcome === 'keep' ? 'Same again…' : 'Split vote. To the dice…'}
      </div>
    );

  const vote = async (v: 'swap' | 'keep') => {
    playSound('pop_tap');
    setErr(null);
    const e = await onVote(v);
    if (e) setErr(e);
  };
  const chip = (who: string, v: 'swap' | 'keep' | undefined) => (
    <span className={cn('inline-flex items-center gap-1 rounded-full border-2 px-2 py-0.5', v ? 'border-ink bg-card' : 'border-dashed border-ink/40 text-ink-soft')}>
      {who}: {v === 'swap' ? 'swap' : v === 'keep' ? 'keep' : '…'}
    </span>
  );
  return (
    <div className="pb-1">
      <p className="mb-2 text-center text-sm font-semibold">
        Swap seats? <span className="text-ink-soft">{iAsked ? `${them} asks next, you hide one.` : `You ask next, ${them} hides one.`}</span>
      </p>
      <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
        <button type="button" disabled={Boolean(mine)} onClick={() => void vote('swap')} className={cn('btn-press h-12 bg-cobalt text-on-cobalt [--press:4px]', mine === 'swap' && 'ring-4 ring-cobalt/30', mine && mine !== 'swap' && 'opacity-40')}>
          <ArrowLeftRight className="h-4 w-4" /> Swap
        </button>
        <button type="button" disabled={Boolean(mine)} onClick={() => void vote('keep')} className={cn('btn-press h-12 bg-card [--press:4px]', mine === 'keep' && 'ring-4 ring-ink/20', mine && mine !== 'keep' && 'opacity-40')}>
          <RotateCcw className="h-4 w-4" /> Keep
        </button>
        <button type="button" onClick={() => router.push('/')} className="btn-press h-12 w-12 bg-card [--press:3px]" aria-label="Leave to the front page">
          <Home className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold" aria-live="polite">
        {chip('You', mine)}
        {chip(them, theirs ? (mine ? theirs : undefined) : undefined)}
        {theirs && !mine && <span className="text-ink-soft">{them} has voted</span>}
        {!theyHere && <span className="text-ink-soft">{them} stepped away</span>}
      </p>
      {err && <p className="text-center text-sm text-tomato">{err}</p>}
    </div>
  );
}
