/**
 * Server side of the word games. Every word and question goes through here, so
 * scores can't be made up on the client: words are checked against the board and
 * the dictionary, timed games stop accepting words when the clock runs out, and the
 * Twenty-One secret never leaves the server until the game is over.
 */
import { FieldValue } from 'firebase-admin/firestore';

import { adminDb } from '@/lib/firebase-admin';
import { ApiError } from '@/lib/social/errors';
import { enqueueNotification } from '@/lib/social/notifications';
import type { RequestUser } from '@/lib/social/types';

import {
  answerAsk,
  ASK_POOL,
  asksScore,
  asksSolved,
  botAsks,
  botPlays,
  fitsBoard,
  makeBoard,
  newSeed,
  rng,
  scoreOf,
  solve,
  type AskAnswer,
  type Ask,
} from './engine';
import {
  ASK_BUDGET,
  cleanText,
  GUESS_ANSWERS,
  OPEN_ANSWERS,
  openScore,
  openSolved,
  WORD_GAME_BY_ID,
  type AsksVariant,
  type BotLevel,
  type OpenAnswer,
  type OpenQ,
  type PlayStyle,
  type WordGameId,
} from './modes';
import { fiveLetterWords, playDictionary } from './dictionary.server';
import { recordPair } from './pairs.server';

export const PLAYS = 'plays';
const GRACE_MS = 5000;
const TEAM = 'team';

// Firestore update maps with dotted paths.
type Patch = Record<string, any>;

const today = () => new Date().toISOString().slice(0, 10);

export interface PlayDoc {
  game: WordGameId;
  style: PlayStyle;
  seed: string;
  bot: BotLevel | null;
  createdBy: string;
  players: string[];
  names: Record<string, string>;
  invitee: string | null;
  status: 'open' | 'live' | 'done';
  day: string;
  createdAt: string;
  startedAt: Record<string, number>;
  finishedAt: Record<string, number>;
  words: Record<string, string[]>;
  /** Twenty-One: secrets[uid] is the word uid must find (TEAM in co-op). */
  secrets?: Record<string, string>;
  /** Twenty-One versus: the creator's word for whoever joins. */
  pendingSecret?: string | null;
  log?: Record<string, AskAnswer[]>;
  /** Twenty-One "open" round: free questions, answered by the other player. */
  variant?: AsksVariant;
  qa?: Record<string, OpenQ[]>;
  result?: {
    scores: Record<string, number>;
    winner: string | 'draw' | null;
    bot?: { score: number; words?: string[]; log?: AskAnswer[] };
  } | null;
  rematchId?: string | null;
}

const nameOf = (u: RequestUser) => u.username || u.displayName || 'Player';
const secondsOf = (game: WordGameId) => WORD_GAME_BY_ID.get(game)?.seconds ?? null;
const asksSecretFor = (seed: string) => {
  const r = rng(`asks-secret:${seed}`);
  return ASK_POOL[Math.floor(r() * ASK_POOL.length)];
};

/* ── create / join ────────────────────────────────────────────────────── */

const SECRET_MAX = 40;
const QUESTION_MAX = 140;
const NOTE_MAX = 80;

/** An open-round secret: anything readable, 2 to 40 characters. */
function openSecret(raw: unknown) {
  const s = cleanText(raw, SECRET_MAX);
  if (s.length < 2 || !/[\p{L}\p{N}]/u.test(s)) throw new ApiError(400, 'Write something for them to find', { code: 'bad_word' });
  return s;
}

export async function createPlay(
  user: RequestUser,
  input: {
    game: WordGameId;
    style: PlayStyle;
    bot?: BotLevel;
    invitee?: string | null;
    wordForThem?: string | null;
    seed?: string;
    variant?: AsksVariant;
  }
) {
  const { game } = input;
  const open = game === 'asks' && input.variant === 'open';
  // An open round needs a person on the other side to answer.
  const style: PlayStyle = open ? 'pvp' : input.style;
  const seed = input.seed ?? newSeed();
  const now = new Date().toISOString();
  const doc: PlayDoc = {
    game,
    style,
    seed,
    bot: style === 'bot' ? input.bot ?? 'steady' : null,
    createdBy: user.uid,
    players: [user.uid],
    names: { [user.uid]: nameOf(user) },
    invitee: style === 'pvp' || style === 'coop' ? input.invitee ?? null : null,
    status: style === 'solo' || style === 'bot' ? 'live' : 'open',
    day: today(),
    createdAt: now,
    startedAt: {},
    finishedAt: {},
    words: {},
    result: null,
    rematchId: null,
  };

  if (open) {
    doc.variant = 'open';
    doc.qa = {};
    doc.secrets = {};
    doc.pendingSecret = openSecret(input.wordForThem);
  } else if (game === 'asks') {
    doc.log = {};
    if (style === 'pvp') {
      const w = (input.wordForThem ?? '').toLowerCase().trim();
      if (!(await fiveLetterWords()).has(w)) throw new ApiError(400, 'Pick a real five-letter word for them', { code: 'bad_word' });
      doc.pendingSecret = w;
      doc.secrets = {};
    } else if (style === 'coop') {
      doc.secrets = { [TEAM]: asksSecretFor(seed) };
    } else {
      doc.secrets = { [user.uid]: asksSecretFor(seed) };
    }
  }

  const ref = adminDb.collection(PLAYS).doc();
  await ref.set(doc);

  if (doc.invitee && doc.invitee !== user.uid) {
    await enqueueNotification({
      userId: doc.invitee,
      type: 'game-invite',
      payload: {
        from: user.uid,
        fromDisplayName: nameOf(user),
        playId: ref.id,
        game,
        style,
        variant: doc.variant ?? null,
      },
    }).catch(() => undefined);
  }
  return ref.id;
}

export async function joinPlay(user: RequestUser, id: string, wordForThem?: string | null) {
  const ref = adminDb.collection(PLAYS).doc(id);
  const words5 = await fiveLetterWords();
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    if (d.players.includes(user.uid)) return;
    if (d.status !== 'open' || d.players.length >= 2) throw new ApiError(409, 'This game is full', { code: 'full' });
    if (d.invitee && d.invitee !== user.uid) throw new ApiError(403, 'This invite is for someone else', { code: 'not_invited' });
    const patch: Patch = {
      players: [...d.players, user.uid],
      [`names.${user.uid}`]: nameOf(user),
      status: 'live',
    };
    if (d.variant === 'open') {
      patch[`secrets.${user.uid}`] = d.pendingSecret;
      patch[`secrets.${d.createdBy}`] = openSecret(wordForThem);
      patch.pendingSecret = null;
    } else if (d.game === 'asks' && d.style === 'pvp') {
      const w = (wordForThem ?? '').toLowerCase().trim();
      if (!words5.has(w)) throw new ApiError(400, 'Pick a real five-letter word for them', { code: 'bad_word' });
      patch[`secrets.${user.uid}`] = d.pendingSecret;
      patch[`secrets.${d.createdBy}`] = w;
      patch.pendingSecret = null;
    }
    tx.update(ref, patch);
  });
}

/* ── playing ──────────────────────────────────────────────────────────── */

async function load(id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, 'This game no longer exists');
  return { ref, d: snap.data() as PlayDoc };
}

const mustPlay = (d: PlayDoc, uid: string) => {
  if (!d.players.includes(uid)) throw new ApiError(403, 'Join the game first', { code: 'not_player' });
};

export async function startPlay(user: RequestUser, id: string) {
  const { ref, d } = await load(id);
  mustPlay(d, user.uid);
  if (d.startedAt[user.uid]) return;
  await ref.update({ [`startedAt.${user.uid}`]: Date.now() });
}

export async function submitWord(user: RequestUser, id: string, raw: string) {
  const word = String(raw ?? '').toLowerCase().trim();
  const { ref, d } = await load(id);
  mustPlay(d, user.uid);
  if (d.game === 'asks') throw new ApiError(400, 'Wrong game');
  if (d.finishedAt[user.uid]) throw new ApiError(409, 'Your round is over', { code: 'finished' });
  const started = d.startedAt[user.uid];
  const secs = secondsOf(d.game);
  if (!started) throw new ApiError(409, 'Start the clock first');
  if (secs && Date.now() > started + secs * 1000 + GRACE_MS) throw new ApiError(409, 'Time is up', { code: 'time' });

  const board = makeBoard(d.game, d.seed);
  const dict = await playDictionary();
  if (!dict.has(word) || !fitsBoard(board, word)) return { ok: false as const, reason: 'not_word' };
  const mine = d.words[user.uid] ?? [];
  if (mine.includes(word)) return { ok: false as const, reason: 'repeat' };
  if (d.style === 'coop' && Object.values(d.words).some((w) => w.includes(word))) return { ok: false as const, reason: 'teammate' };
  await ref.update({ [`words.${user.uid}`]: FieldValue.arrayUnion(word) });
  return { ok: true as const, word };
}

export async function askQuestion(user: RequestUser, id: string, ask: Ask) {
  const { ref, d } = await load(id);
  mustPlay(d, user.uid);
  if (d.game !== 'asks') throw new ApiError(400, 'Wrong game');
  const key = d.style === 'coop' ? TEAM : user.uid;
  const secret = d.secrets?.[key];
  if (!secret) throw new ApiError(409, 'Waiting for your opponent to pick your word', { code: 'waiting_word' });
  if (d.finishedAt[user.uid]) throw new ApiError(409, 'You’re done', { code: 'finished' });
  if (ask.kind === 'guess' && !(await fiveLetterWords()).has(ask.word))
    return { ok: false as const, reason: 'not_word' };

  let entry: AskAnswer | null = null;
  let done = false;
  await adminDb.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).data() as PlayDoc;
    const log = cur.log?.[key] ?? [];
    if (log.length >= ASK_BUDGET || asksSolved(log)) throw new ApiError(409, 'No questions left', { code: 'finished' });
    entry = { ask, yes: answerAsk(secret, ask), by: user.uid };
    const next = [...log, entry];
    done = asksSolved(next) || next.length >= ASK_BUDGET;
    const patch: Patch = { [`log.${key}`]: next };
    if (!cur.startedAt[user.uid]) patch[`startedAt.${user.uid}`] = Date.now();
    if (done) {
      const finishers = d.style === 'coop' ? cur.players : [user.uid];
      for (const p of finishers) patch[`finishedAt.${p}`] = Date.now();
    }
    tx.update(ref, patch);
  });
  if (done) await maybeFinalize(id);
  return { ok: true as const, entry: entry!, done, secret: done ? secret : undefined };
}

/** Open round: ask the other player something (or make a guess). One question waits at a time. */
export async function askOpen(user: RequestUser, id: string, rawText: unknown, guess: boolean) {
  const q = cleanText(rawText, QUESTION_MAX);
  if (q.length < 2) throw new ApiError(400, 'Write a question first');
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    mustPlay(d, user.uid);
    if (d.variant !== 'open') throw new ApiError(400, 'Wrong game');
    if (!d.secrets?.[user.uid]) throw new ApiError(409, 'Waiting for your friend to join', { code: 'waiting_word' });
    if (d.finishedAt[user.uid]) throw new ApiError(409, 'You’re done', { code: 'finished' });
    const log = d.qa?.[user.uid] ?? [];
    if (log.some((l) => !l.a)) throw new ApiError(409, 'Wait for an answer to your last question', { code: 'pending' });
    if (log.length >= ASK_BUDGET) throw new ApiError(409, 'No questions left', { code: 'finished' });
    const patch: Patch = { [`qa.${user.uid}`]: [...log, { q, guess, at: Date.now() }] };
    if (!d.startedAt[user.uid]) patch[`startedAt.${user.uid}`] = Date.now();
    tx.update(ref, patch);
  });
}

/** Open round: answer the other player's question number `index`. */
export async function answerOpen(user: RequestUser, id: string, index: number, raw: unknown, rawNote: unknown) {
  const ref = adminDb.collection(PLAYS).doc(id);
  let done = false;
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    mustPlay(d, user.uid);
    if (d.variant !== 'open') throw new ApiError(400, 'Wrong game');
    const asker = d.players.find((p) => p !== user.uid);
    if (!asker) throw new ApiError(409, 'Nobody to answer yet');
    const log = [...(d.qa?.[asker] ?? [])];
    const entry = log[index];
    if (!entry) throw new ApiError(404, 'No such question');
    if (entry.a) return; // already answered; a double tap is harmless
    const allowed = (entry.guess ? GUESS_ANSWERS : OPEN_ANSWERS).map((a) => a.id);
    if (!allowed.includes(raw as OpenAnswer)) throw new ApiError(400, 'Pick an answer');
    const note = cleanText(rawNote, NOTE_MAX);
    log[index] = { ...entry, a: raw as OpenAnswer, ...(note && !entry.guess ? { note } : {}) };
    const patch: Patch = { [`qa.${asker}`]: log };
    done = openSolved(log) || (log.length >= ASK_BUDGET && log.every((l) => l.a));
    if (done && !d.finishedAt[asker]) patch[`finishedAt.${asker}`] = Date.now();
    tx.update(ref, patch);
  });
  if (done) await maybeFinalize(id);
}

export async function finishPlay(user: RequestUser, id: string) {
  const { ref, d } = await load(id);
  mustPlay(d, user.uid);
  if (!d.finishedAt[user.uid]) await ref.update({ [`finishedAt.${user.uid}`]: Date.now() });
  await maybeFinalize(id);
}

/** Close out anyone whose clock ran out without saying so (closed tab, lost signal). */
async function sweepClocks(id: string, d: PlayDoc) {
  const secs = secondsOf(d.game);
  if (!secs) return false;
  const patch: Record<string, number> = {};
  for (const p of d.players) {
    const s = d.startedAt[p];
    if (s && !d.finishedAt[p] && Date.now() > s + secs * 1000 + GRACE_MS) patch[`finishedAt.${p}`] = s + secs * 1000;
  }
  if (!Object.keys(patch).length) return false;
  await adminDb.collection(PLAYS).doc(id).update(patch);
  return true;
}

async function maybeFinalize(id: string) {
  const { ref, d } = await load(id);
  if (d.status === 'done') return;
  const humans = d.players;
  const needed = d.style === 'pvp' || d.style === 'coop' ? 2 : 1;
  if (humans.length < needed || !humans.every((p) => d.finishedAt[p])) return;

  const scores: Record<string, number> = {};
  let winner: string | 'draw' | null = null;
  let bot: NonNullable<PlayDoc['result']>['bot'];

  if (d.variant === 'open') {
    for (const p of humans) scores[p] = openScore(d.qa?.[p] ?? []);
  } else if (d.game === 'asks') {
    if (d.style === 'coop') {
      const s = asksScore(d.log?.[TEAM] ?? []);
      for (const p of humans) scores[p] = s;
    } else for (const p of humans) scores[p] = asksScore(d.log?.[p] ?? []);
    if (d.style === 'bot') {
      const log = botAsks(d.secrets![humans[0]], d.bot ?? 'steady', d.seed);
      bot = { score: asksScore(log), log };
    }
  } else {
    if (d.style === 'coop') {
      const team = [...new Set(humans.flatMap((p) => d.words[p] ?? []))];
      for (const p of humans) scores[p] = scoreOf(team);
    } else for (const p of humans) scores[p] = scoreOf(d.words[p] ?? []);
    if (d.style === 'bot') {
      const all = solve(makeBoard(d.game, d.seed), await playDictionary());
      const plays = botPlays(d.game, d.seed, d.bot ?? 'steady', all, secondsOf(d.game) ?? 60);
      bot = { score: scoreOf(plays.map((p) => p.word)), words: plays.map((p) => p.word) };
    }
  }

  if (d.style === 'pvp') {
    const [a, b] = humans;
    winner = scores[a] === scores[b] ? 'draw' : scores[a] > scores[b] ? a : b;
  } else if (d.style === 'bot' && bot) {
    const me = humans[0];
    winner = scores[me] === bot.score ? 'draw' : scores[me] > bot.score ? me : 'bot';
  }

  const committed = await adminDb.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).data() as PlayDoc;
    if (cur.status === 'done') return false;
    tx.update(ref, { status: 'done', result: { scores, winner, ...(bot ? { bot } : {}) } });
    return true;
  });
  if (committed && (d.style === 'pvp' || d.style === 'coop')) {
    await recordPair({
      a: humans[0],
      b: humans[1],
      mode: d.game,
      kind: d.style === 'coop' ? 'coop' : 'pvp',
      winner: d.style === 'pvp' ? winner : null,
      teamScore: d.style === 'coop' ? scores[humans[0]] : undefined,
    }).catch((e) => console.error('pair record failed', e));
  }
}

/* ── reading ──────────────────────────────────────────────────────────── */

/** What a given reader may see: no secrets, and no rival words until you're finished. */
export async function readPlay(uid: string, id: string) {
  let { d } = await load(id);
  if (d.status === 'live' && (await sweepClocks(id, d))) {
    await maybeFinalize(id);
    d = (await load(id)).d;
  }
  const done = d.status === 'done';
  const meDone = Boolean(d.finishedAt[uid]) || done;
  const words: Record<string, string[]> = {};
  for (const [p, w] of Object.entries(d.words)) {
    if (p === uid || done || d.style === 'coop' || meDone) words[p] = w;
    else words[p] = [];
  }
  const counts = Object.fromEntries(Object.entries(d.words).map(([p, w]) => [p, w.length]));
  const log: Record<string, AskAnswer[]> = {};
  if (d.log) {
    for (const [k, l] of Object.entries(d.log)) {
      if (k === uid || k === TEAM || done || meDone) log[k] = l;
      else log[k] = l.map((e) => ({ ...e, ask: { kind: 'has', letter: '?' } as Ask }));
    }
  }
  const other = d.players.find((p) => p !== uid) ?? null;
  const open = d.variant === 'open';
  return {
    id,
    game: d.game,
    variant: (d.variant ?? 'letters') as AsksVariant,
    /** Open round: every question both ways (each side answers the other's). */
    qa: open ? (d.qa ?? {}) : {},
    /** Open round: what I wrote for the other player to find, so I can answer. */
    iWrote: open ? ((other ? d.secrets?.[other] : null) ?? (d.createdBy === uid ? d.pendingSecret : null) ?? null) : null,
    style: d.style,
    seed: d.seed,
    bot: d.bot,
    createdBy: d.createdBy,
    players: d.players,
    names: d.names,
    invitee: d.invitee,
    status: d.status,
    createdAt: d.createdAt,
    startedAt: d.startedAt,
    finishedAt: d.finishedAt,
    words,
    counts,
    log,
    needsWordFromMe: d.game === 'asks' && d.style === 'pvp' && d.status === 'open' && !d.players.includes(uid),
    // In an open round, the asker's own secret stays hidden until the end like any other.
    waitingForWord: d.game === 'asks' && d.style === 'pvp' && d.players.includes(uid) && !d.secrets?.[uid],
    secret: done ? (d.style === 'coop' ? d.secrets?.[TEAM] : d.secrets?.[uid]) ?? null : null,
    theirSecret: done && d.style === 'pvp' ? Object.fromEntries(Object.entries(d.secrets ?? {})) : null,
    result: d.result ?? null,
    rematchId: d.rematchId ?? null,
  };
}

export type PlayView = Awaited<ReturnType<typeof readPlay>>;

export async function rematch(user: RequestUser, id: string, wordForThem?: string | null) {
  const { ref, d } = await load(id);
  mustPlay(d, user.uid);
  if (d.rematchId) return d.rematchId;
  const other = d.players.find((p) => p !== user.uid) ?? null;
  const newId = await createPlay(user, {
    game: d.game,
    style: d.style,
    bot: d.bot ?? undefined,
    invitee: d.style === 'pvp' || d.style === 'coop' ? other : null,
    wordForThem,
    variant: d.variant,
  });
  await ref.update({ rematchId: newId });
  return newId;
}
