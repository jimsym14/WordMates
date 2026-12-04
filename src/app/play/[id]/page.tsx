'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Bot, Handshake, Info, LogOut, RotateCcw, Swords, User, Users } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useGameDock } from '@/components/dock/corner-dock';
import { usePlay, type PlayView } from '@/components/play/use-play';
import { RackBoard } from '@/components/play/rack-board';
import { TrailBoard } from '@/components/play/trail-board';
import { SpliceBoard } from '@/components/play/splice-board';
import { AsksBoard } from '@/components/play/asks-board';
import { OpenAsksBoard } from '@/components/play/open-asks-board';
import { AnythingRoom } from '@/components/play/duel/anything-room';
import { CrosswordBoard } from '@/components/play/crossword-board';
import { ImposterRoom } from '@/components/play/imposter-room';
import { forgetActiveGame, useActiveGameMarker } from '@/lib/active-game';
import { GiveUpButton, LeaveSoloDialog } from '@/components/play/leave-solo-dialog';
import { LobbyInviteBar } from '@/components/play/lobby-invite-bar';
import { PairRecord } from '@/components/play/pair-record';
import { PlayerName } from '@/components/profile/player-name';
import { GameBanner, type BannerPlayer } from '@/components/game/game-banner';
import type { WordVerdict } from '@/components/play/board-kit';
import { loadPlayDictionary } from '@/lib/play/dictionary';
import { botPlays, fitsBoard, isCommon, makeBoard, scoreOf, solve, type Board } from '@/lib/play/engine';
import { botCrosswordRun, crosswordScore } from '@/lib/play/crossword';
import { IMPOSTER_RULES } from '@/lib/play/imposter';
import { useToast } from '@/hooks/use-toast';
import { useRewards } from '@/components/rewards-provider';
import { ASKS_VARIANTS, BOT_LEVELS, CROSSWORD_VARIANTS, openSolved, playGameName, STYLE_LABEL, WORD_GAME_BY_ID, wordPoints, type WordGameId } from '@/lib/play/modes';
import { SPEED_RULES } from '@/lib/play/speed';
import { SpeedVersus } from '@/components/play/speed-versus';
import { cn } from '@/lib/utils';
import { socialPost, socialRequest } from '@/lib/social-client';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { ACCENT, DemoBubbles, DemoCipher, DemoCrossword, DemoRack, DemoSplice, DemoTrail, ModeInfoPanel } from '@/components/play/mode-kit';
import { howToSteps, type HowToId } from '@/components/play/how-to';

const BOT_ID = 'bot';

export default function PlayPage() {
  const id = String(useParams<{ id: string }>()?.id ?? '');
  const router = useRouter();
  const { userId, profile } = useFirebase();
  const { view: rawView, error, act, sendWord, ask, here, shaking, setShaking, setView, bump } = usePlay(id);
  const view = useMemo(() => (rawView ? withReadableNames(rawView, userId, profile?.username) : rawView), [rawView, userId, profile?.username]);
  const def = view ? WORD_GAME_BY_ID.get(view.game) : null;

  const leavingRef = useRef(false);
  const givingUpRef = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const [givingUp, setGivingUp] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);

  const isSoloOrBot = Boolean(view && (view.style === 'solo' || view.style === 'bot'));
  const isSeatedLive = Boolean(view && userId && view.players.includes(userId) && view.status !== 'done');

  // Register presence on the play doc so all-absent games close after the grace window.
  useEffect(() => {
    if (!id || !isSeatedLive) return;
    let alive = true;
    void socialPost<{ closed?: boolean }>(`/api/play/${encodeURIComponent(id)}`, { action: 'here' })
      .then((res) => {
        if (alive && res?.closed) {
          forgetActiveGame(id);
        }
      })
      .catch(() => undefined);

    const markAway = () => {
      if (givingUpRef.current) return;
      void socialRequest(`/api/play/${encodeURIComponent(id)}`, {
        method: 'POST',
        body: JSON.stringify({ action: 'away' }),
        keepalive: true,
      }).catch(() => undefined);
    };

    window.addEventListener('pagehide', markAway);
    return () => {
      alive = false;
      window.removeEventListener('pagehide', markAway);
      markAway();
    };
  }, [id, isSeatedLive]);

  const leave = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    givingUpRef.current = true;
    setGivingUp(true);
    setLeaving(true);
    setLeaveDialogOpen(false);
    forgetActiveGame(id);
    const shouldDeleteOrLeave = Boolean(
      view &&
        userId &&
        view.players.includes(userId) &&
        view.status !== 'done' &&
        (view.game === 'imposter' || view.status === 'open' || view.players.length <= 1)
    );
    const dest = view?.game === 'imposter' ? '/lobbies?section=imposter' : '/';
    if (shouldDeleteOrLeave) {
      void socialPost(`/api/play/${encodeURIComponent(id)}`, { action: 'leave' })
        .catch(() => undefined)
        .finally(() => router.push(dest));
    } else {
      router.push(dest);
    }
  }, [id, router, userId, view, setLeaveDialogOpen]);

  const stepAway = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    setLeaveDialogOpen(false);
    // Keep ActiveGame remembered and start the short absence timer on the server.
    void socialRequest(`/api/play/${encodeURIComponent(id)}`, {
      method: 'POST',
      body: JSON.stringify({ action: 'away' }),
      keepalive: true,
    })
      .catch(() => undefined)
      .finally(() => router.push('/'));
  };

  const handleBack = () => {
    if (isSoloOrBot && isSeatedLive) {
      setLeaveDialogOpen(true);
      return;
    }
    if (view && view.status === 'live' && view.players.length >= 2 && userId && view.players.includes(userId)) {
      stepAway();
      return;
    }
    leave();
  };

  const giveUpInPlace = useCallback(() => {
    if (!view || !isSeatedLive) return;
    forgetActiveGame(id);
    void act('finish').catch(() => undefined);
  }, [act, id, isSeatedLive, view]);

  const name = view ? playGameName(view.game) : '';
  const dock = useMemo(
    () =>
      view && name
        ? {
            title: `${name}, ${view.variant === 'open' ? 'anything' : STYLE_LABEL[view.style].toLowerCase()}`,
            rules: rulesFor(view),
            leaveLabel: isSoloOrBot && isSeatedLive ? 'Give up' : 'Leave game',
            onLeave: isSoloOrBot && isSeatedLive ? giveUpInPlace : leave,
          }
        : null,
    [view, name, isSoloOrBot, isSeatedLive, giveUpInPlace, leave],
  );
  useGameDock(dock);
  const seated = Boolean(!givingUp && view && userId && view.players.includes(userId));
  useActiveGameMarker(seated && view && name ? { kind: 'play', id: view.id, label: view.variant === 'open' ? 'Twenty-One, Anything' : name } : null, view?.status === 'done');

  // Imposter party table: full-viewport room with live clues, dossier peek, ballot, and table talk.
  if (view?.game === 'imposter' && view.imposter && userId) {
    return <ImposterRoom view={view} me={userId} act={act} here={here} onLeave={leave} />;
  }

  // Speed against a friend: its own screens, same live channel.
  if (view?.game === 'speed' && view.speed && userId) {
    return (
      <SpeedVersus
        view={{ ...view, speed: view.speed }}
        me={userId}
        act={act}
        setView={setView}
        bump={bump}
        here={here}
        players={bannerPlayers(view, userId, here)}
        onLeave={leave}
      />
    );
  }

  // Anything, duel version: the whole screen is the chat.
  if (view?.duel && userId && (view.players.includes(userId) || view.status === 'open')) {
    return <AnythingRoom view={view} me={userId} act={act} here={here} shaking={shaking} setShaking={setShaking} onLeave={leave} />;
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title={def?.name ?? ' '}
        onBack={handleBack}
        mode={view ? { icon: STYLE_ICON[view.style], label: STYLE_LABEL[view.style], detail: modeDetail(view, def?.seconds) } : undefined}
        players={view && userId ? bannerPlayers(view, userId, here) : undefined}
        together={view?.style === 'coop'}
        extra={
          isSoloOrBot && isSeatedLive ? (
            <GiveUpButton onGiveUp={giveUpInPlace} />
          ) : null
        }
      />

      {error && !view && (
        <div className="mt-16 text-center">
          <p className="font-display text-2xl font-bold">{error}</p>
          <button type="button" onClick={leave} className="btn-press mt-6 h-11 bg-card px-5 [--press:3px]">
            Front page
          </button>
        </div>
      )}
      {!view && !error && <div className="mx-auto mt-20 h-10 w-10 animate-spin rounded-full border-4 border-ink/20 border-t-ink" aria-label="Loading" />}
      {view && userId && <Game view={view} me={userId} act={act} sendWord={sendWord} ask={ask} here={here} onLeave={leave} />}

      <LeaveSoloDialog
        open={leaveDialogOpen}
        onOpenChange={setLeaveDialogOpen}
        onComeBack={stepAway}
        onGiveUp={leave}
        busy={leaving}
        hasClock={Boolean(def?.seconds)}
      />
    </div>
  );
}

/**
 * Older games stored a guest's uid as their name. Show my own handle for me,
 * and "Guest" for anyone whose stored name is just their uid.
 */
function withReadableNames(view: PlayView, me: string | null, myName?: string | null): PlayView {
  const names: Record<string, string> = {};
  for (const [uid, name] of Object.entries(view.names ?? {})) names[uid] = !name || name === uid ? 'Guest' : name;
  if (me && myName) names[me] = myName;
  return { ...view, names };
}

const STYLE_ICON = { solo: User, bot: Bot, pvp: Swords, coop: Handshake, party: Users } as const;

/** Who is seated: me first, then the other seat (a friend, the bot, or an empty seat). Solo games show nobody. */
function bannerPlayers(view: PlayView, me: string, here: Record<string, boolean>): BannerPlayer[] | undefined {
  if (view.style === 'solo') return undefined;
  const seat = (p: string): BannerPlayer => {
    const name = view.names[p] ?? 'Player';
    const wordCount = view.counts[p] ?? 0;
    return {
      id: p,
      uid: p,
      label: name,
      name: <PlayerName uid={p} name={name} className="decoration-1" />,
      here: p === me ? true : Boolean(here[p]),
      // Word games in progress: how many each has found, right on their seat.
      clock: view.game !== 'asks' && view.status !== 'done' && view.startedAt[p] ? `${wordCount} ${wordCount === 1 ? 'word' : 'words'}` : null,
    };
  };
  const seated = view.players.includes(me) ? [me, ...view.players.filter((p) => p !== me)] : view.players;
  const out = seated.map(seat);
  if (view.style === 'bot') out.push({ id: BOT_ID, name: `${BOT_LEVELS.find((b) => b.id === view.bot)?.name ?? 'Steady'} bot`, bot: true, here: true });
  else if (out.length === 1) out.push({ id: 'open-seat', name: 'Waiting for a friend', pending: true });
  return out;
}

/** Mode details for the header line: only what the title and seats don't already say. */
function modeDetail(view: PlayView, seconds?: number | null) {
  if (seconds) return seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds}s`;
  if (view.game === 'asks') return view.variant === 'open' ? 'Anything goes' : '5 letters';
  if (view.game === 'crossword') return view.crosswordVariant === 'cipher' ? 'Codeword' : 'Dictionary';
  return null;
}

/** The rules for this round: Twenty-One's and Crossword's depend on which kind it is. */
function rulesFor(view: PlayView) {
  if (view.game === 'speed') return SPEED_RULES;
  if (view.game === 'imposter') return IMPOSTER_RULES;
  if (view.game === 'asks') return ASKS_VARIANTS.find((v) => v.id === view.variant)?.rules ?? [];
  if (view.game === 'crossword') return CROSSWORD_VARIANTS.find((v) => v.id === view.crosswordVariant)?.rules ?? [];
  return WORD_GAME_BY_ID.get(view.game)?.rules ?? [];
}

function Game({
  view,
  me,
  act,
  sendWord,
  ask,
  here,
  onLeave,
}: {
  view: PlayView;
  me: string;
  act: ReturnType<typeof usePlay>['act'];
  sendWord: ReturnType<typeof usePlay>['sendWord'];
  ask: ReturnType<typeof usePlay>['ask'];
  here: Record<string, boolean>;
  onLeave: () => void;
}) {
  const def = WORD_GAME_BY_ID.get(view.game)!;
  const board = useMemo(() => makeBoard(view.game as WordGameId, view.seed), [view.game, view.seed]);
  const isPlayer = view.players.includes(me);
  const social = view.style === 'pvp' || view.style === 'coop';
  const other = view.players.find((p) => p !== me) ?? null;
  const [dict, setDict] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (view.game !== 'asks' && view.game !== 'crossword') void loadPlayDictionary().then(setDict);
  }, [view.game]);

  if (!isPlayer) {
    if (view.status === 'open') return <JoinCard view={view} act={act} />;
    if (view.status === 'done') return <Results view={view} me={me} board={board} dict={dict} act={act} spectator />;
    return <Notice title="This game is full" body="Both seats are taken." />;
  }
  if (view.status === 'done') return <Results view={view} me={me} board={board} dict={dict} act={act} />;
  if (view.waitingForWord)
    return (
      <section className="mx-auto mt-6 w-full max-w-md space-y-4 text-center">
        <InvitePanel view={view} />
        <p className="text-sm text-ink-soft">
          {view.variant === 'open' ? 'Waiting for your friend to write something for you to find.' : 'Waiting for your friend to pick your word.'}
        </p>
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
        >
          <LogOut className="h-4 w-4" />
          Leave lobby
        </button>
      </section>
    );
  // In an open round you keep answering their questions after you finish your own.
  if (view.variant === 'open') return <OpenPlaying view={view} me={me} other={other} act={act} here={here} />;
  if (view.finishedAt[me]) return <Waiting view={view} me={me} other={other} here={other ? here[other] : false} onLeave={onLeave} />;
  const otherHere = other ? Boolean(here[other]) : undefined;
  if (!view.startedAt[me] && view.game !== 'asks' && view.game !== 'crossword') return <Ready view={view} me={me} other={other} act={act} here={otherHere} onLeave={onLeave} />;

  return <Playing view={view} me={me} board={board} dict={dict} act={act} sendWord={sendWord} ask={ask} social={social} def={def} otherHere={otherHere} />;
}

/* ── before play ──────────────────────────────────────────────────────── */

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-16 text-center">
      <p className="font-display text-3xl font-extrabold">{title}</p>
      <p className="mt-2 text-ink-soft">{body}</p>
    </div>
  );
}

function shareUrl(id: string) {
  return typeof window === 'undefined' ? `/play/${id}` : `${window.location.origin}/play/${id}`;
}

function InvitePanel({ view }: { view: PlayView }) {
  return <LobbyInviteBar code={view.id} url={shareUrl(view.id)} isPrivate={Boolean(view.invitee)} className="w-full" />;
}

function JoinCard({ view, act }: { view: PlayView; act: ReturnType<typeof usePlay>['act'] }) {
  const def = WORD_GAME_BY_ID.get(view.game)!;
  const { playSound } = useSound();
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const host = view.names[view.createdBy] ?? 'A friend';
  const open = view.variant === 'open';
  const ready = !view.needsWordFromMe || (open ? word.trim().length >= 2 : word.length === 5);
  const join = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('join', view.needsWordFromMe ? { wordForThem: word } : {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t join');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="mx-auto mt-8 w-full max-w-md">
      <div className="sheet p-6 text-center">
        <p className="kicker">{STYLE_LABEL[view.style]}</p>
        <p className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> {view.style === 'coop' ? 'wants a partner' : 'challenges you'}
        </p>
        <ul className="mt-4 space-y-1 text-left text-[0.95rem]">
          {rulesFor(view).map((r) => (
            <li key={r} className="flex gap-2">
              <span className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
              {r}
            </li>
          ))}
        </ul>
        {view.needsWordFromMe && open && (
          <label className="mt-5 block text-left">
            <span className="font-semibold">Something for {host} to find</span>
            <input
              value={word}
              onChange={(e) => setWord(e.target.value.slice(0, 40))}
              placeholder="A person, place or thing"
              className="mt-1.5 h-12 w-full rounded-md border-2 border-ink bg-card px-3 text-lg font-semibold"
              autoComplete="off"
            />
            <span className="mt-1 block text-xs text-ink-soft">Only {host} has to find it. You answer their questions.</span>
          </label>
        )}
        {view.needsWordFromMe && !open && (
          <label className="mt-5 block text-left">
            <span className="font-semibold">Pick a five-letter word for {host}</span>
            <input
              value={word}
              onChange={(e) =>
                setWord(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z]/g, '')
                    .slice(0, 5),
                )
              }
              className="mt-1.5 h-12 w-full rounded-md border-2 border-ink bg-card px-3 font-display text-xl font-bold uppercase tracking-widest"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        )}
        {err && <p className="mt-3 text-sm text-tomato">{err}</p>}
        <button type="button" disabled={busy || !ready} onClick={() => void join()} className="btn-press mt-5 h-12 w-full bg-pink text-on-pink [--press:4px]">
          {busy ? 'Joining…' : 'Join'}
        </button>
      </div>
    </section>
  );
}

function Ready({ view, me, other, act, here, onLeave }: { view: PlayView; me: string; other: string | null; act: ReturnType<typeof usePlay>['act']; here?: boolean; onLeave: () => void }) {
  const def = WORD_GAME_BY_ID.get(view.game)!;
  const { playSound, playCue } = useSound();
  const [count, setCount] = useState<number | null>(null);
  const [info, setInfo] = useState(false);
  useScrollLock(count !== null || info);
  const accent = def.accent;
  const howId: HowToId =
    view.game === 'asks'
      ? view.variant === 'open'
        ? 'asks-open'
        : 'asks-letters'
      : view.game === 'crossword'
        ? view.crosswordVariant === 'cipher'
          ? 'crossword-cipher'
          : 'crossword-clues'
        : (view.game as 'rack' | 'trail' | 'splice');
  const demo =
    view.game === 'rack' ? (
      <DemoRack />
    ) : view.game === 'trail' ? (
      <DemoTrail />
    ) : view.game === 'splice' ? (
      <DemoSplice />
    ) : view.game === 'crossword' ? (
      view.crosswordVariant === 'cipher' ? (
        <DemoCipher />
      ) : (
        <DemoCrossword />
      )
    ) : (
      <DemoBubbles q={view.variant === 'open' ? 'Is it alive?' : 'Has an E?'} a={view.variant === 'open' ? 'No' : 'Yes, 1'} />
    );
  const begin = () => {
    playSound('ready');
    setCount(3);
  };
  useEffect(() => {
    if (count === null) return;
    playCue({ kind: 'countdown', step: count });
    if (count === 0) {
      void act('start');
      return;
    }
    const t = window.setTimeout(() => setCount((c) => (c === null ? null : c - 1)), 700);
    return () => window.clearTimeout(t);
  }, [count, act, playCue]);

  return (
    <section className="mx-auto mt-4 w-full max-w-md space-y-4 pb-8">
      {view.status === 'open' && view.style !== 'solo' && <InvitePanel view={view} />}
      {other && (view.style === 'pvp' || view.style === 'coop') && (
        <PairRecord other={other} otherName={view.names[other]} mode={view.game} kind={view.style} />
      )}
      <div className={cn('relative overflow-hidden rounded-xl border-2 border-ink p-4 shadow-print', ACCENT[accent].bg, ACCENT[accent].on)}>
        <span className="halftone pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30" aria-hidden />
        <div className="relative flex items-center gap-4">
          <div className="grid min-h-[5.5rem] w-[7.5rem] shrink-0 place-items-center rounded-lg border-2 border-ink bg-card p-2 text-ink">{demo}</div>
          <div className="min-w-0">
            <p className="font-display text-xl font-extrabold leading-tight">{def.blurb}</p>
            {def.seconds ? <p className="mt-0.5 text-sm font-semibold opacity-90">{def.seconds} seconds on the clock</p> : null}
            <button
              type="button"
              onClick={() => {
                playSound('pop_tap');
                setInfo(true);
              }}
              className="mt-2 inline-flex h-8 items-center gap-1 rounded-full border-2 border-ink bg-paper px-2.5 text-xs font-bold text-ink shadow-print-sm"
            >
              <Info className="h-3.5 w-3.5" strokeWidth={2.75} /> How to play
            </button>
          </div>
        </div>
      </div>
      {info && (
        <div className="fixed inset-0 z-50">
          <ModeInfoPanel open onClose={() => setInfo(false)} accent={accent} title={def.name} steps={howToSteps(howId)} />
        </div>
      )}
      <div className="space-y-2.5">
        <button type="button" onClick={begin} disabled={count !== null} className={cn('btn-press h-14 w-full text-lg [--press:4px]', ACCENT[accent].bg, ACCENT[accent].on)}>
          Start the clock
        </button>
        {view.style !== 'solo' && (
          <button
            type="button"
            onClick={onLeave}
            disabled={count !== null}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
          >
            <LogOut className="h-4 w-4" />
            Leave lobby
          </button>
        )}
      </div>
      {count !== null && (
        <div className="no-pan fixed inset-0 z-50 grid place-items-center overflow-hidden bg-ink/70" aria-live="assertive">
          <span key={count} className="numeral animate-stamp-in text-[9rem] font-black leading-none text-paper drop-shadow-[6px_6px_0_hsl(var(--pink))]">
            {count === 0 ? 'Go' : count}
          </span>
        </div>
      )}
    </section>
  );
}

/* ── playing ──────────────────────────────────────────────────────────── */

function Playing({
  view,
  me,
  board,
  dict,
  act,
  sendWord,
  ask,
  social,
  def,
  otherHere,
}: {
  view: PlayView;
  me: string;
  board: Board;
  dict: Set<string> | null;
  act: ReturnType<typeof usePlay>['act'];
  sendWord: ReturnType<typeof usePlay>['sendWord'];
  ask: ReturnType<typeof usePlay>['ask'];
  social: boolean;
  def: NonNullable<ReturnType<typeof WORD_GAME_BY_ID.get>>;
  otherHere?: boolean;
}) {
  const { playCue } = useSound();
  const [found, setFound] = useState<string[]>(view.words[me] ?? []);
  const team = useMemo(() => (view.style === 'coop' ? view.players.filter((p) => p !== me).flatMap((p) => view.words[p] ?? []) : []), [view, me]);
  const started = view.startedAt[me] ?? 0;
  const deadline = def.seconds && started ? started + def.seconds * 1000 : null;
  const [now, setNow] = useState(() => Date.now());
  const ended = useRef(false);

  useEffect(() => {
    if (!deadline && view.game !== 'crossword') return;
    const t = window.setInterval(() => setNow(Date.now()), deadline ? 200 : 1000);
    return () => window.clearInterval(t);
  }, [deadline, view.game]);

  const leftMs = deadline ? Math.max(0, deadline - now) : null;
  const lastWarn = useRef(0);
  useEffect(() => {
    if (leftMs === null) return;
    const s = Math.ceil(leftMs / 1000);
    if (s <= 5 && s > 0 && s !== lastWarn.current) {
      lastWarn.current = s;
      playCue({ kind: 'clockWarn' });
    }
    if (leftMs === 0 && !ended.current) {
      ended.current = true;
      void act('finish').catch(() => undefined);
    }
  }, [leftMs, act, playCue]);

  // Bot: replays its run against the same clock.
  const botRun = useMemo(() => {
    if (view.style !== 'bot' || !dict || board.kind === 'asks' || !def.seconds) return null;
    return botPlays(view.game as WordGameId, view.seed, view.bot ?? 'steady', solve(board, dict), def.seconds);
  }, [view.style, view.game, view.seed, view.bot, dict, board, def.seconds]);
  const botSoFar = botRun && deadline ? botRun.filter((p) => p.at <= def.seconds! * 1000 - (leftMs ?? 0)) : [];

  // Optimistic: the dictionary and board are already here, so a word that passes
  // locally scores at once. The server still checks it; if it disagrees (clock,
  // or a co-op partner got there first) the word comes back off the list.
  const { toast } = useToast();
  const onWord = useCallback(
    async (w: string): Promise<WordVerdict> => {
      if (leftMs === 0) return 'time';
      if (found.includes(w)) return 'repeat';
      if (team.includes(w)) return 'teammate';
      if (dict && !dict.has(w)) return 'not_word';
      const confirmLocally = Boolean(dict) && fitsBoard(board, w);
      const send = sendWord(w).then(
        (r) => (r.ok ? 'ok' : ((r.reason as WordVerdict) ?? 'not_word')),
        (e: unknown): WordVerdict => (e instanceof Error && /time/i.test(e.message) ? 'time' : 'not_word'),
      );
      if (!confirmLocally) {
        const v = await send;
        if (v === 'ok') setFound((f) => (f.includes(w) ? f : [...f, w]));
        return v;
      }
      setFound((f) => (f.includes(w) ? f : [...f, w]));
      void send.then((v) => {
        if (v === 'ok' || v === 'repeat') return;
        setFound((f) => f.filter((x) => x !== w));
        toast({
          title: `${w.toUpperCase()} didn’t count`,
          description: v === 'teammate' ? 'Your partner found it first.' : v === 'time' ? 'It landed after the clock.' : 'The server didn’t accept it.',
        });
      });
      return 'ok';
    },
    [dict, board, found, team, leftMs, sendWord, toast],
  );

  const myScore = scoreOf(found);
  const teamScore = scoreOf([...new Set([...found, ...team])]);

  if (board.kind === 'crossword') {
    const cwMe = view.cwSolved?.[me] ?? [];
    const cwTeam = view.style === 'coop' ? view.players.filter((p) => p !== me).flatMap((p) => view.cwSolved?.[p] ?? []) : [];
    const cwReveals = view.cwReveals?.[me] ?? 0;
    const cwBot = view.style === 'bot' ? botCrosswordRun(board, view.seed, view.bot ?? 'steady') : null;
    const elapsedMs = started ? Math.max(0, now - started) : 0;
    const cwBotSoFar = cwBot ? cwBot.steps.filter((s) => s.at <= elapsedMs) : [];
    const livePts = crosswordScore(
      board,
      view.style === 'coop' ? [...cwMe, ...cwTeam] : cwMe,
      cwReveals,
      Math.round(elapsedMs / 1000)
    );

    return (
      <div className="mt-2 flex flex-1 flex-col">
        {view.status === 'open' && social && (
          <div className="mb-3">
            <InvitePanel view={view} />
          </div>
        )}
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-bold text-ink-soft">
            Seed <span className="font-code font-bold text-ink">#{view.seed.slice(0, 6).toUpperCase()}</span>
          </span>
          <span className="text-right">
            <span className="numeral text-xl font-black leading-none">{livePts.toLocaleString()}</span>
            <span className="ml-1 text-[0.7rem] font-bold text-ink-soft">{view.style === 'coop' ? 'team' : 'pts'}</span>
          </span>
        </div>
        {cwBot && (
          <div className="mb-2 flex items-center justify-between rounded-md border-[1.5px] border-ink/25 bg-card px-3 py-1.5 text-xs">
            <span className="flex items-center gap-1.5 font-bold">
              <Bot className="h-3.5 w-3.5" /> Bot progress
            </span>
            <span className="numeral font-black">
              {cwBotSoFar.length}/{board.entries.length} words
            </span>
          </div>
        )}
        <CrosswordBoard
          key={view.id}
          board={board}
          variant={view.crosswordVariant}
          solved={cwMe}
          teamSolved={cwTeam}
          reveals={cwReveals}
          disabled={false}
          onSolveWord={async (entryId, w) => {
            await act('cw_word', { entryId, word: w });
          }}
          onReveal={async () => {
            await act('cw_reveal');
          }}
        />
        <button
          type="button"
          onClick={() => void act('finish')}
          className="mx-auto mt-3 mb-6 block text-sm text-ink-soft underline underline-offset-4"
        >
          Finish & see answers
        </button>
      </div>
    );
  }

  if (board.kind === 'asks') {
    const key = view.style === 'coop' ? 'team' : me;
    return (
      <div className="mt-4">
        <AsksBoard
          log={view.log[key] ?? []}
          names={view.names}
          disabled={false}
          showCount={view.style !== 'pvp'}
          onAsk={async (q) => {
            try {
              const r = await ask(q);
              return { ok: r.ok, reason: r.reason };
            } catch (e) {
              return { ok: false, reason: e instanceof Error ? e.message : undefined };
            }
          }}
        />
        <button type="button" onClick={() => void act('finish')} className="mx-auto mt-6 block text-sm text-ink-soft underline underline-offset-4">
          Give up
        </button>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-1 flex-col">
      {/* Clock and scores */}
      <div className="flex items-center gap-3">
        <span className={cn('numeral w-14 text-2xl font-extrabold tabular-nums', (leftMs ?? 99999) <= 10000 && 'text-tomato')}>
          {leftMs !== null ? `${Math.floor(leftMs / 60000)}:${String(Math.ceil((leftMs % 60000) / 1000) % 60).padStart(2, '0')}` : ''}
        </span>
        <div className="relative h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
          <div
            className={cn('absolute inset-y-0 left-0 transition-[width] duration-200 ease-linear', (leftMs ?? 1e9) <= 10000 ? 'bg-tomato' : 'bg-sun')}
            style={{ width: `${deadline ? ((leftMs ?? 0) / (def.seconds! * 1000)) * 100 : 100}%` }}
          />
        </div>
        <span className="text-right">
          <span className="numeral block text-2xl font-extrabold leading-none">{(view.style === 'coop' ? teamScore : myScore).toLocaleString()}</span>
          <span className="text-[0.7rem] text-ink-soft">{view.style === 'coop' ? 'team' : 'points'}</span>
        </span>
      </div>
      {botRun && (
        <div className="mt-2 flex items-center justify-between rounded-md border-[1.5px] border-ink/25 px-3 py-1.5 text-sm">
          <span className="flex items-center gap-1.5 font-semibold">
            <Bot className="h-4 w-4" /> So far
          </span>
          <span className="numeral font-bold">
            {scoreOf(botSoFar.map((b) => b.word)).toLocaleString()} · {botSoFar.length} words
          </span>
        </div>
      )}

      <div className="mt-2 flex-1">
        {board.kind === 'rack' && <RackBoard board={board} found={found} team={team} dict={dict} disabled={leftMs === 0} onWord={onWord} />}
        {board.kind === 'trail' && <TrailBoard board={board} found={found} team={team} dict={dict} disabled={leftMs === 0} onWord={onWord} />}
        {board.kind === 'splice' && <SpliceBoard board={board} found={found} team={team} dict={dict} disabled={leftMs === 0} onWord={onWord} />}
      </div>
    </div>
  );
}

function OpenPlaying({
  view,
  me,
  other,
  act,
  here,
}: {
  view: PlayView;
  me: string;
  other: string | null;
  act: ReturnType<typeof usePlay>['act'];
  here: Record<string, boolean>;
}) {
  const { playCue } = useSound();
  const theirs = other ? (view.qa[other] ?? []) : [];
  const pending = theirs.filter((q) => !q.a).length;
  // A new question for me: a cue so it doesn't go unnoticed.
  const seen = useRef(pending);
  useEffect(() => {
    if (pending > seen.current) playCue({ kind: 'reveal', marks: ['present'], staggerMs: 0, flipMs: 180 });
    seen.current = pending;
  }, [pending, playCue]);

  const run = async (action: string, extra: Record<string, unknown>) => {
    try {
      await act(action, extra);
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'That didn’t go through';
    }
  };
  return (
    <div className="mt-4 pb-10">
      {view.status === 'open' && <div className="mb-4"><InvitePanel view={view} /></div>}
      <OpenAsksBoard
        me={me}
        other={other}
        names={view.names}
        qa={view.qa}
        iWrote={view.iWrote}
        finished={Boolean(view.finishedAt[me])}
        otherHere={other ? Boolean(here[other]) : false}
        onAsk={(text, guess) => run('question', { text, guess })}
        onAnswer={(index, answer, note) => run('answer', { index, answer, note })}
      />
      {!view.finishedAt[me] && (
        <button type="button" onClick={() => void act('finish')} className="mx-auto mt-6 block text-sm text-ink-soft underline underline-offset-4">
          Give up my questions
        </button>
      )}
    </div>
  );
}

/* ── after play ───────────────────────────────────────────────────────── */

function Waiting({ view, me, other, here, onLeave }: { view: PlayView; me: string; other: string | null; here?: boolean; onLeave: () => void }) {
  const score =
    view.game === 'asks'
      ? null
      : view.game === 'crossword'
        ? (view.cwSolved?.[me] ?? []).reduce((t, id) => {
            const b = makeBoard('crossword', view.seed);
            if (b.kind !== 'crossword') return t;
            const e = b.entries.find((x) => x.id === id);
            return t + (e ? e.word.length * 200 : 0);
          }, 0)
        : scoreOf(view.words[me] ?? []);
  return (
    <section className="mx-auto mt-8 w-full max-w-md space-y-5 text-center">
      <p className="font-display text-3xl font-extrabold">Your round is in</p>
      {score !== null && (
        <p>
          <span className="numeral text-5xl font-black">{score.toLocaleString()}</span>
          <span className="ml-2 text-ink-soft">points, {(view.words[me] ?? []).length} words</span>
        </p>
      )}
      <p className="text-ink-soft">
        {other
          ? here
            ? `${view.names[other]} is playing now. You’ll see both scores here.`
            : `Waiting for ${view.names[other]} to play. You’ll see both scores here.`
          : 'Waiting for your friend to open the link.'}
      </p>
      {!other && <InvitePanel view={view} />}
      <button
        type="button"
        onClick={onLeave}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
      >
        <LogOut className="h-4 w-4" />
        Leave lobby
      </button>
    </section>
  );
}

function Results({
  view,
  me,
  board,
  dict,
  act,
  spectator,
}: {
  view: PlayView;
  me: string;
  board: Board;
  dict: Set<string> | null;
  act: ReturnType<typeof usePlay>['act'];
  spectator?: boolean;
}) {
  const router = useRouter();
  const fx = useFx();
  const { playSound } = useSound();
  const def = WORD_GAME_BY_ID.get(view.game)!;
  const r = view.result;
  const other = view.players.find((p) => p !== me) ?? null;
  const left = spectator ? view.players[0] : me;
  const right = view.style === 'bot' ? BOT_ID : spectator ? view.players[1] : other;
  const nameOf = (p: string | null) => (p === BOT_ID ? 'Bot' : p ? (view.names[p] ?? 'Player') : '');
  const scoreFor = (p: string | null) => (p === BOT_ID ? (r?.bot?.score ?? 0) : p ? (r?.scores[p] ?? 0) : 0);
  const outcome = view.style === 'coop' || view.style === 'solo' || spectator ? null : r?.winner === 'draw' ? 'draw' : r?.winner === me ? 'win' : 'loss';
  const isAsks = view.game === 'asks';
  const isOpen = view.variant === 'open';

  const { claim } = useRewards();
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current || !r || spectator) return;
    fired.current = true;
    const pay = () => void claim({ source: 'play', id: view.id });
    if (outcome)
      void fx
        .fire({
          kind: 'game',
          outcome,
          mode: view.style === 'bot' ? 'solo' : 'pvp',
          title: outcome === 'win' ? 'You win' : outcome === 'loss' ? `${nameOf(right)} wins` : 'Draw',
          detail: `${scoreFor(left).toLocaleString()} to ${scoreFor(right).toLocaleString()}`,
        })
        .then(pay);
    else {
      if (view.style === 'coop') playSound('win');
      pay();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r]);

  const words = (p: string | null) => (p === BOT_ID ? (r?.bot?.words ?? []) : p ? (view.words[p] ?? []) : []);
  const mine = words(left);
  const theirs = words(right);
  const missed = useMemo(() => {
    if (isAsks) return [];
    const got = new Set([...mine, ...theirs]);
    if (board.kind === 'crossword') {
      return board.entries.map((e) => e.word).filter((w) => !got.has(w));
    }
    if (!dict) return [];
    return solve(board, dict)
      .filter((w) => !got.has(w) && isCommon(w))
      .slice(0, 18);
  }, [isAsks, dict, board, mine, theirs]);

  const [busy, setBusy] = useState(false);
  const [rematchWord, setRematchWord] = useState('');
  const needWord = isAsks && view.style === 'pvp';
  const wordOk = isOpen ? rematchWord.trim().length >= 2 : rematchWord.length === 5;
  const rematch = async () => {
    setBusy(true);
    try {
      const v = await socialPost<{ id?: string }>(`/api/play/${view.id}`, { action: 'rematch', ...(needWord ? { wordForThem: rematchWord } : {}) });
      if (v?.id) router.push(`/play/${v.id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mt-5 w-full max-w-lg space-y-5 pb-10">
      <div className="text-center">
        {outcome && (
          <span className={cn('stamp text-2xl', outcome === 'win' ? 'text-kelly' : outcome === 'loss' ? 'text-tomato' : 'text-ink')}>
            {outcome === 'win' ? 'You win' : outcome === 'loss' ? 'You lose' : 'Draw'}
          </span>
        )}
        {view.style === 'coop' && <p className="kicker">Team score</p>}
        {view.style === 'solo' && <p className="kicker">Final score</p>}
      </div>

      {/* Score line */}
      <div className={cn('grid items-end gap-2 text-center sm:gap-3', right && view.style !== 'coop' ? 'grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]' : 'grid-cols-1')}>
        <div className="min-w-0 animate-press-in">
          <p className={cn('truncate font-display font-bold', (view.style === 'coop' ? 'You two' : nameOf(left)).length > 13 ? 'text-sm sm:text-base' : 'text-base sm:text-lg')}>
            {view.style === 'coop' ? 'You two' : nameOf(left)}
          </p>
          <p className="numeral text-[clamp(2.1rem,9.5vw,3rem)] font-black leading-tight">{scoreFor(left).toLocaleString()}</p>
          <p className="text-sm text-ink-soft">{isAsks ? askLine(view, left) : `${mine.length} ${mine.length === 1 ? 'word' : 'words'}`}</p>
        </div>
        {right && view.style !== 'coop' && (
          <>
            <span className="pb-6 font-display text-lg font-black text-ink-soft sm:text-xl">vs</span>
            <div className="min-w-0 animate-press-in" style={{ '--d': '120ms' } as CSSProperties}>
              <p className={cn('truncate font-display font-bold', nameOf(right).length > 13 ? 'text-sm sm:text-base' : 'text-base sm:text-lg')}>
                {right === BOT_ID ? 'Bot' : <PlayerName uid={right} name={nameOf(right)} />}
              </p>
              <p className="numeral text-[clamp(2.1rem,9.5vw,3rem)] font-black leading-tight">{scoreFor(right).toLocaleString()}</p>
              <p className="text-sm text-ink-soft">{isAsks ? askLine(view, right) : `${theirs.length} ${theirs.length === 1 ? 'word' : 'words'}`}</p>
            </div>
          </>
        )}
      </div>

      {isAsks && (
        <div className="sheet-flat p-4 text-center">
          {isOpen && view.theirSecret ? (
            <p>
              You were finding <b>{view.secret}</b>. {nameOf(other)} was finding <b>{other ? view.theirSecret[other] : ''}</b>.
            </p>
          ) : view.style === 'pvp' && view.theirSecret ? (
            <p>
              Your word was <b className="uppercase">{view.secret}</b>. {nameOf(other)}’s was{' '}
              <b className="uppercase">{other ? view.theirSecret[other] : ''}</b>.
            </p>
          ) : (
            <p>
              The word was <b className="text-xl uppercase">{view.secret ?? '—'}</b>
            </p>
          )}
        </div>
      )}

      {other && !spectator && (view.style === 'pvp' || view.style === 'coop') && (
        <PairRecord other={other} otherName={view.names[other]} mode={view.game} kind={view.style} />
      )}

      {!isAsks && (
        <div className="space-y-4">
          <WordColumns
            left={{ name: view.style === 'coop' ? 'You' : nameOf(left), words: mine }}
            right={right ? { name: nameOf(right), words: theirs } : null}
            pointsFor={view.game === 'crossword' ? (w) => w.length * 200 : (w) => wordPoints(w.length)}
          />
          {missed.length > 0 && (
            <div>
              <p className="font-display text-lg font-bold">Nobody found</p>
              <p className="mt-1.5 flex flex-wrap gap-1.5">
                {missed.map((w) => (
                  <span key={w} className="rounded border border-dashed border-ink/40 px-1.5 py-0.5 text-[0.8rem] font-bold uppercase text-ink-soft">
                    {w}
                  </span>
                ))}
              </p>
            </div>
          )}
        </div>
      )}

      {!spectator && (
        <div className="space-y-2 pt-2">
          {needWord && isOpen && (
            <input
              value={rematchWord}
              onChange={(e) => setRematchWord(e.target.value.slice(0, 40))}
              placeholder="Something for them to find next time"
              aria-label="Something for your opponent to find"
              className="h-12 w-full rounded-md border-2 border-ink bg-card px-3 text-lg font-semibold"
            />
          )}
          {needWord && !isOpen && (
            <input
              value={rematchWord}
              onChange={(e) =>
                setRematchWord(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z]/g, '')
                    .slice(0, 5),
                )
              }
              placeholder="Word for them next time"
              aria-label="Five-letter word for your opponent"
              className="h-12 w-full rounded-md border-2 border-ink bg-card px-3 font-display text-lg font-bold uppercase tracking-widest"
            />
          )}
          {view.rematchId ? (
            <button type="button" onClick={() => router.push(`/play/${view.rematchId}`)} className="btn-press h-12 w-full bg-pink text-on-pink [--press:4px]">
              <RotateCcw className="h-4 w-4" /> Open the rematch
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || (needWord && !wordOk)}
              onClick={() => void rematch()}
              className="btn-press h-12 w-full bg-pink text-on-pink [--press:4px]"
            >
              <RotateCcw className="h-4 w-4" />{' '}
              {view.game === 'crossword' && (view.style === 'solo' || view.style === 'bot')
                ? 'Next puzzle'
                : view.style === 'solo' || view.style === 'bot'
                  ? 'Play again'
                  : 'Rematch'}
            </button>
          )}
          <button type="button" onClick={() => router.push('/')} className="btn-press h-11 w-full bg-card [--press:3px]">
            Front page
          </button>
        </div>
      )}
      <p className="text-center text-xs text-ink-soft">{def.name}</p>
    </section>
  );
}

function askLine(view: PlayView, p: string | null) {
  if (view.variant === 'open') {
    const log = view.qa[p ?? ''] ?? [];
    return openSolved(log) ? `found it in ${log.length}` : 'didn’t find it';
  }
  if (p === BOT_ID) {
    const log = view.result?.bot?.log ?? [];
    return log.some((l) => l.ask.kind === 'guess' && l.yes) ? `found it in ${log.length}` : 'didn’t find it';
  }
  const log = view.log[view.style === 'coop' ? 'team' : (p ?? '')] ?? [];
  return log.some((l) => l.ask.kind === 'guess' && l.yes) ? `found it in ${log.length}` : 'didn’t find it';
}

function WordColumns({
  left,
  right,
  pointsFor = (w) => wordPoints(w.length),
}: {
  left: { name: string; words: string[] };
  right: { name: string; words: string[] } | null;
  pointsFor?: (w: string) => number;
}) {
  const both = new Set(left.words.filter((w) => right?.words.includes(w)));
  const col = (c: { name: string; words: string[] }) => (
    <div className="min-w-0">
      <p className="truncate border-b-2 border-ink pb-1 font-display font-bold">{c.name}</p>
      <ul className="mt-1.5 space-y-0.5">
        {[...c.words]
          .sort((a, b) => b.length - a.length || a.localeCompare(b))
          .map((w) => (
            <li key={w} className="flex items-baseline justify-between gap-2 text-sm">
              <span className={cn('font-bold uppercase', both.has(w) && 'text-ink-soft line-through decoration-ink/30')}>{w}</span>
              <span className="numeral text-xs text-ink-soft">{pointsFor(w)}</span>
            </li>
          ))}
      </ul>
    </div>
  );
  return (
    <div className={cn('grid gap-5', right ? 'grid-cols-2' : 'grid-cols-1')}>
      {col(left)}
      {right && col(right)}
    </div>
  );
}
