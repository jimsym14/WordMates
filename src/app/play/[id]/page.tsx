'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Bot, Check, Copy, Handshake, Info, RotateCcw, Swords, User, Users } from 'lucide-react';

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
import { PairRecord } from '@/components/play/pair-record';
import { PlayerName } from '@/components/profile/player-name';
import { ProfileFrame } from '@/components/profile-frame';
import { GameBanner, type BannerPlayer } from '@/components/game/game-banner';
import type { WordVerdict } from '@/components/play/board-kit';
import { loadPlayDictionary } from '@/lib/play/dictionary';
import { botPlays, fitsBoard, isCommon, makeBoard, scoreOf, solve, type Board } from '@/lib/play/engine';
import { useToast } from '@/hooks/use-toast';
import { useRewards } from '@/components/rewards-provider';
import { ASKS_VARIANTS, BOT_LEVELS, openSolved, STYLE_LABEL, WORD_GAME_BY_ID, wordPoints } from '@/lib/play/modes';
import { cn } from '@/lib/utils';
import { socialPost } from '@/lib/social-client';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { ACCENT, DemoBubbles, DemoRack, DemoSplice, DemoTrail, ModeInfoPanel } from '@/components/play/mode-kit';
import { howToSteps, type HowToId } from '@/components/play/how-to';

const BOT_ID = 'bot';

export default function PlayPage() {
  const id = String(useParams<{ id: string }>()?.id ?? '');
  const router = useRouter();
  const { userId, profile } = useFirebase();
  const { view: rawView, error, act, sendWord, ask, here } = usePlay(id);
  const view = useMemo(() => (rawView ? withReadableNames(rawView, userId, profile?.username) : rawView), [rawView, userId, profile?.username]);
  const def = view ? WORD_GAME_BY_ID.get(view.game) : null;

  const leave = useCallback(() => router.push('/'), [router]);
  const dock = useMemo(
    () =>
      view && def
        ? {
            title: `${def.name}, ${view.variant === 'open' ? 'anything' : STYLE_LABEL[view.style].toLowerCase()}`,
            rules: rulesFor(view),
            leaveLabel: 'Leave game',
            onLeave: leave,
          }
        : null,
    [view, def, leave],
  );
  useGameDock(dock);

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title={def?.name ?? ' '}
        onBack={leave}
        mode={
          view
            ? {
                icon: STYLE_ICON[view.style],
                label: STYLE_LABEL[view.style],
                detail: def?.seconds ? (def.seconds % 60 === 0 ? `${def.seconds / 60} min` : `${def.seconds}s`) : null,
              }
            : undefined
        }
        players={view && userId ? bannerPlayers(view, userId, here) : undefined}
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
      {view && userId && <Game view={view} me={userId} act={act} sendWord={sendWord} ask={ask} here={here} />}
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

const STYLE_ICON = { solo: User, bot: Bot, pvp: Swords, coop: Handshake } as const;

/** Who is seated, and whether each has the game open. Solo games show nobody. */
function bannerPlayers(view: PlayView, me: string, here: Record<string, boolean>): BannerPlayer[] | undefined {
  if (view.style === 'solo') return undefined;
  const seated: BannerPlayer[] = view.players.map((p) => ({
    id: p,
    name: p === me ? 'You' : <PlayerName uid={p} name={view.names[p] ?? 'Player'} className="decoration-1" />,
    here: p === me ? true : Boolean(here[p]),
  }));
  if (view.style === 'bot') seated.push({ id: BOT_ID, name: `${BOT_LEVELS.find((b) => b.id === view.bot)?.name ?? 'Steady'} bot`, here: true });
  return seated;
}

/** The rules for this round: Twenty-One's depend on which kind it is. */
function rulesFor(view: PlayView) {
  if (view.game === 'asks') return ASKS_VARIANTS.find((v) => v.id === view.variant)?.rules ?? [];
  return WORD_GAME_BY_ID.get(view.game)?.rules ?? [];
}

function Game({
  view,
  me,
  act,
  sendWord,
  ask,
  here,
}: {
  view: PlayView;
  me: string;
  act: ReturnType<typeof usePlay>['act'];
  sendWord: ReturnType<typeof usePlay>['sendWord'];
  ask: ReturnType<typeof usePlay>['ask'];
  here: Record<string, boolean>;
}) {
  const def = WORD_GAME_BY_ID.get(view.game)!;
  const board = useMemo(() => makeBoard(view.game, view.seed), [view.game, view.seed]);
  const isPlayer = view.players.includes(me);
  const social = view.style === 'pvp' || view.style === 'coop';
  const other = view.players.find((p) => p !== me) ?? null;
  const [dict, setDict] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (view.game !== 'asks') void loadPlayDictionary().then(setDict);
  }, [view.game]);

  if (!isPlayer) {
    if (view.status === 'open') return <JoinCard view={view} act={act} />;
    if (view.status === 'done') return <Results view={view} me={me} board={board} dict={dict} act={act} spectator />;
    return <Notice title="This game is full" body="Both seats are taken." />;
  }
  if (view.status === 'done') return <Results view={view} me={me} board={board} dict={dict} act={act} />;
  if (view.waitingForWord)
    return (
      <InvitePanel
        view={view}
        title="Waiting for your friend"
        body={view.variant === 'open' ? 'They write something for you to find when they join.' : 'They pick the word you have to find when they join.'}
      />
    );
  // In an open round you keep answering their questions after you finish your own.
  if (view.variant === 'open') return <OpenPlaying view={view} me={me} other={other} act={act} here={here} />;
  if (view.finishedAt[me]) return <Waiting view={view} me={me} other={other} here={other ? here[other] : false} />;
  const otherHere = other ? Boolean(here[other]) : undefined;
  if (!view.startedAt[me] && view.game !== 'asks') return <Ready view={view} me={me} other={other} act={act} here={otherHere} />;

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

function InvitePanel({ view, title, body }: { view: PlayView; title: string; body: string }) {
  const { playSound } = useSound();
  const [copied, setCopied] = useState(false);
  const url = shareUrl(view.id);
  const copy = async () => {
    playSound('pop_tap');
    try {
      if (navigator.share && /Mobi/.test(navigator.userAgent)) await navigator.share({ title: 'WordMates', url });
      else await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* dismissed */
    }
  };
  return (
    <section className="sheet mx-auto mt-6 w-full max-w-md p-5 text-center">
      <p className="font-display text-2xl font-extrabold">{title}</p>
      <p className="mt-1 text-ink-soft">{body}</p>
      <div className="mt-4 flex items-center gap-2 rounded-md border-2 border-dashed border-ink/50 bg-paper-sunk px-3 py-2 text-left">
        <span className="min-w-0 flex-1 truncate font-mono text-sm">{url.replace(/^https?:\/\//, '')}</span>
        <button type="button" onClick={() => void copy()} className="btn-press h-9 shrink-0 bg-cobalt px-3 text-sm text-on-cobalt [--press:2px]">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
      {view.invitee && <p className="mt-3 text-sm text-ink-soft">Invite sent. It’s in their notifications too.</p>}
    </section>
  );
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

/** Face-off card: two seats with avatar, name and presence, and a stamp between them. */
function Versus({ view, me, other, here }: { view: PlayView; me: string; other: string | null; here?: boolean }) {
  if (view.style === 'solo') return null;
  const coop = view.style === 'coop';
  const botName = `${BOT_LEVELS.find((b) => b.id === view.bot)?.name ?? 'Steady'} bot`;
  const rightName = view.style === 'bot' ? botName : other ? (view.names[other] ?? 'Player') : null;
  return (
    <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border-2 border-ink bg-card px-3 py-4 shadow-print-sm">
      <Seat name={view.names[me] ?? 'You'} uid={me} caption="You" online tone="pink" />
      <span
        className={cn(
          'stamp z-10 -rotate-6 px-2.5 py-1 font-display text-lg font-black',
          coop ? 'text-kelly' : 'text-pink'
        )}
        aria-label={coop ? 'together with' : 'versus'}
      >
        {coop ? '&' : 'VS'}
      </span>
      {rightName ? (
        <Seat
          name={rightName}
          uid={view.style === 'bot' ? null : other}
          caption={view.style === 'bot' ? 'Computer' : here === undefined ? 'Friend' : here ? 'In the game' : 'Away'}
          online={view.style === 'bot' ? true : here}
          tone="cobalt"
          bot={view.style === 'bot'}
        />
      ) : (
        <div className="flex flex-col items-center gap-1.5 text-center text-ink-soft">
          <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-dashed border-ink/40 font-display text-xl">?</span>
          <span className="text-sm font-semibold">Waiting for a friend</span>
        </div>
      )}
    </div>
  );
}

function Seat({
  name,
  uid,
  caption,
  online,
  tone,
  bot,
}: {
  name: string;
  uid: string | null;
  caption: string;
  online?: boolean;
  tone: 'pink' | 'cobalt';
  bot?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
      {bot ? (
        <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-ink bg-cobalt text-on-cobalt">
          <Bot className="h-6 w-6" />
        </span>
      ) : (
        <ProfileFrame name={name} size={48} tone={tone} online={online} />
      )}
      <span className="w-full min-w-0 font-display text-lg font-extrabold leading-tight">
        {uid ? <PlayerName uid={uid} name={name} className="mx-auto block decoration-1" /> : <span className="block truncate">{name}</span>}
      </span>
      <span className={cn('text-xs font-medium', online === false ? 'text-ink-soft' : online ? 'text-kelly' : 'text-ink-soft')}>{caption}</span>
    </div>
  );
}

function Ready({ view, me, other, act, here }: { view: PlayView; me: string; other: string | null; act: ReturnType<typeof usePlay>['act']; here?: boolean }) {
  const def = WORD_GAME_BY_ID.get(view.game)!;
  const { playSound, playCue } = useSound();
  const [count, setCount] = useState<number | null>(null);
  const [info, setInfo] = useState(false);
  useScrollLock(count !== null || info);
  const accent = def.accent;
  const howId: HowToId = view.game === 'asks' ? (view.variant === 'open' ? 'asks-open' : 'asks-letters') : view.game;
  const demo =
    view.game === 'rack' ? <DemoRack /> : view.game === 'trail' ? <DemoTrail /> : view.game === 'splice' ? <DemoSplice /> : <DemoBubbles q={view.variant === 'open' ? 'Is it alive?' : 'Has an E?'} a={view.variant === 'open' ? 'No' : 'Yes, 1'} />;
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
    <section className="mx-auto mt-6 w-full max-w-md space-y-5">
      <Versus view={view} me={me} other={other} here={here} />
      {view.status === 'open' && view.style !== 'solo' && (
        <InvitePanel
          view={view}
          title="Send this to your friend"
          body={view.style === 'pvp' ? 'You can play your round now; they play theirs when they open it.' : 'Words either of you find count for the team.'}
        />
      )}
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
      <button type="button" onClick={begin} disabled={count !== null} className={cn('btn-press h-14 w-full text-lg [--press:4px]', ACCENT[accent].bg, ACCENT[accent].on)}>
        Start the clock
      </button>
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
    if (!deadline) return;
    const t = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(t);
  }, [deadline]);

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
    return botPlays(view.game, view.seed, view.bot ?? 'steady', solve(board, dict), def.seconds);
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

  if (board.kind === 'asks') {
    const key = view.style === 'coop' ? 'team' : me;
    return (
      <div className="mt-4">
        <div className="mb-4">
          <Versus view={view} me={me} other={view.players.find((p) => p !== me) ?? null} here={otherHere} />
        </div>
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
      {(botRun || (social && view.players.length > 1)) && (
        <div className="mt-2 flex items-center justify-between rounded-md border-[1.5px] border-ink/25 px-3 py-1.5 text-sm">
          <span className="flex items-center gap-1.5 font-semibold">
            {botRun ? <Bot className="h-4 w-4" /> : <Users className="h-4 w-4" />}
            {!botRun && otherHere !== undefined && (
              <span
                className={cn('h-2 w-2 rounded-full border border-ink', otherHere ? 'bg-kelly' : 'bg-card')}
                aria-label={otherHere ? 'In the game now' : 'Not in the game right now'}
              />
            )}
            {botRun ? 'Bot' : (view.names[view.players.find((p) => p !== me) ?? ''] ?? 'Friend')}
          </span>
          <span className="numeral font-bold">
            {botRun
              ? `${scoreOf(botSoFar.map((b) => b.word)).toLocaleString()} · ${botSoFar.length} words`
              : view.style === 'coop'
                ? `${team.length} words`
                : `${view.counts[view.players.find((p) => p !== me) ?? ''] ?? 0} words`}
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
      <div className="mb-4">
        <Versus view={view} me={me} other={other} here={other ? here[other] : undefined} />
      </div>
      {view.status === 'open' && (
        <InvitePanel view={view} title="Send this to your friend" body="They write something for you to find, then you both start asking." />
      )}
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

function Waiting({ view, me, other, here }: { view: PlayView; me: string; other: string | null; here?: boolean }) {
  const score = view.game === 'asks' ? null : scoreOf(view.words[me] ?? []);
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
      {!other && <InvitePanel view={view} title="Still need a player" body="Send them the link." />}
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
    if (isAsks || !dict) return [];
    const got = new Set([...mine, ...theirs]);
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
      <div className={cn('grid items-end gap-3 text-center', right && view.style !== 'coop' ? 'grid-cols-[1fr_auto_1fr]' : 'grid-cols-1')}>
        <div className="animate-press-in">
          <p className="truncate font-display text-lg font-bold">{view.style === 'coop' ? 'You two' : nameOf(left)}</p>
          <p className="numeral text-5xl font-black">{scoreFor(left).toLocaleString()}</p>
          <p className="text-sm text-ink-soft">{isAsks ? askLine(view, left) : `${mine.length} words`}</p>
        </div>
        {right && view.style !== 'coop' && (
          <>
            <span className="pb-6 font-display text-xl font-black text-ink-soft">vs</span>
            <div className="animate-press-in" style={{ '--d': '120ms' } as CSSProperties}>
              <p className="truncate font-display text-lg font-bold">{right === BOT_ID ? 'Bot' : <PlayerName uid={right} name={nameOf(right)} />}</p>
              <p className="numeral text-5xl font-black">{scoreFor(right).toLocaleString()}</p>
              <p className="text-sm text-ink-soft">{isAsks ? askLine(view, right) : `${theirs.length} words`}</p>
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
              <RotateCcw className="h-4 w-4" /> {view.style === 'solo' || view.style === 'bot' ? 'Play again' : 'Rematch'}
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

function WordColumns({ left, right }: { left: { name: string; words: string[] }; right: { name: string; words: string[] } | null }) {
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
              <span className="numeral text-xs text-ink-soft">{wordPoints(w.length)}</span>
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
