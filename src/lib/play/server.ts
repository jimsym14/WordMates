/**
 * Server side of the word games. Every word and question goes through here, so
 * scores can't be made up on the client: words are checked against the board and
 * the dictionary, timed games stop accepting words when the clock runs out, and the
 * Twenty-One secret never leaves the server until the game is over.
 */
import { randomInt } from 'node:crypto';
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
  DUEL_WINS,
  GUESS_ANSWERS,
  newDuel,
  QUESTION_ANSWER_IDS,
  type DuelMethod,
  type DuelState,
  openScore,
  openSolved,
  WORD_GAME_BY_ID,
  type AsksVariant,
  type BotLevel,
  type OpenAnswer,
  type OpenQ,
  type PlayGameId,
  type PlayStyle,
} from './modes';
import { cleanSpeedSetup, SPEED_TRIES, speedDeadline, speedSolved, speedTries, speedWord, type SpeedSetup } from './speed';
import { fiveLetterWords, playDictionary } from './dictionary.server';
import { recordPair } from './pairs.server';

export const PLAYS = 'plays';
const GRACE_MS = 5000;
const ABSENCE_GRACE_MS = 2 * 60 * 1000;
const TEAM = 'team';

// Firestore update maps with dotted paths.
type Patch = Record<string, any>;

const today = () => new Date().toISOString().slice(0, 10);

export interface PlayDoc {
  game: PlayGameId;
  style: PlayStyle;
  seed: string;
  bot: BotLevel | null;
  createdBy: string;
  players: string[];
  /** Players currently viewing this game; when empty, absentClosesAt starts ticking. */
  activePlayers?: string[];
  /** Epoch ms when the game automatically closes if all players remain absent. */
  absentClosesAt?: number | null;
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
  /** Anything, duel version: who asks is settled at the table, then one side asks. */
  duel?: DuelState | null;
  result?: {
    scores: Record<string, number>;
    winner: string | 'draw' | null;
    bot?: { score: number; words?: string[]; log?: AskAnswer[] };
  } | null;
  rematchId?: string | null;
  /** Anything duel: which round of the sitting this is (1 for the first). */
  round?: number;
  /** Speed versus: the clock and word length, and each player's log (tries per word, 0 = missed). */
  speed?: SpeedSetup & { log: Record<string, number[]> };
  /** Anything duel, after the round: each player's answer to "swap roles?". */
  next?: { votes: Record<string, NextVote>; outcome?: 'swap' | 'keep' | 'dice' } | null;
}

/** After a round the table suggests swapping. Both swap: they swap. Both keep: same asker. Split: dice. */
export type NextVote = 'swap' | 'keep';

const nameOf = (u: RequestUser) => u.username || u.displayName || 'Player';
const secondsOf = (game: PlayGameId) => WORD_GAME_BY_ID.get(game)?.seconds ?? null;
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

const PLAY_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makePlayCode(len = 6): string {
  let out = '';
  for (let i = 0; i < len; i++) out += PLAY_CODE_CHARS[randomInt(PLAY_CODE_CHARS.length)];
  return out;
}

async function createPlayRef() {
  for (let attempt = 0; attempt < 5; attempt++) {
    const ref = adminDb.collection(PLAYS).doc(makePlayCode());
    const snap = await ref.get();
    if (!snap.exists) return ref;
  }
  return adminDb.collection(PLAYS).doc();
}

export async function createPlay(
  user: RequestUser,
  input: {
    game: PlayGameId;
    style: PlayStyle;
    bot?: BotLevel;
    invitee?: string | null;
    wordForThem?: string | null;
    seed?: string;
    variant?: AsksVariant;
    speed?: Partial<SpeedSetup> | null;
  }
) {
  const { game } = input;
  const open = game === 'asks' && input.variant === 'open';
  // An open round needs a person on the other side to answer.
  // Twenty-One has no co-op: one secret, one asker. Treat an old co-op request as versus.
  // Speed comes here only to race a friend; solo Speed stays on its own page.
  const style: PlayStyle = open || game === 'speed' || (game === 'asks' && input.style === 'coop') ? 'pvp' : input.style;
  const seed = input.seed ?? newSeed();
  const now = new Date().toISOString();
  const doc: PlayDoc = {
    game,
    style,
    seed,
    bot: style === 'bot' ? input.bot ?? 'steady' : null,
    createdBy: user.uid,
    players: [user.uid],
    activePlayers: [user.uid],
    absentClosesAt: null,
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

  if (game === 'speed') {
    doc.speed = { ...cleanSpeedSetup(input.speed), log: {} };
  } else if (open) {
    doc.variant = 'open';
    doc.qa = {};
    doc.secrets = {};
    doc.pendingSecret = null;
    doc.duel = newDuel();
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

  const ref = await createPlayRef();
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
      activePlayers: Array.from(new Set([...(d.activePlayers ?? []), user.uid])),
      absentClosesAt: null,
      [`names.${user.uid}`]: nameOf(user),
      status: 'live',
    };
    if (d.variant === 'open' && d.duel) {
      // Nothing to write yet: the table decides who picks the secret.
    } else if (d.variant === 'open') {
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

export async function leavePlay(user: RequestUser, id: string): Promise<{ deleted: boolean }> {
  const ref = adminDb.collection(PLAYS).doc(id);
  let deleted = false;
  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      deleted = true;
      return;
    }
    const d = snap.data() as PlayDoc;
    if (!d.players.includes(user.uid)) return;
    const remaining = d.players.filter((p) => p !== user.uid);
    if (remaining.length === 0 && d.status !== 'done') {
      tx.delete(ref);
      deleted = true;
      return;
    }
    if (d.status === 'open') {
      const nextActive = (d.activePlayers ?? []).filter((p) => p !== user.uid);
      tx.update(ref, {
        players: remaining,
        activePlayers: nextActive,
        absentClosesAt: nextActive.length === 0 ? Date.now() + ABSENCE_GRACE_MS : null,
      });
    }
  });
  return { deleted };
}

/**
 * Track whether a seated player is currently present in the game.
 * Whenever every player is absent, a short grace timer starts; if nobody returns
 * before `absentClosesAt`, the game closes automatically.
 */
export async function markPlayPresence(
  user: RequestUser,
  id: string,
  present: boolean
): Promise<{ ok: boolean; absentClosesAt: number | null; closed: boolean }> {
  const ref = adminDb.collection(PLAYS).doc(id);
  let absentClosesAt: number | null = null;
  let closed = false;
  let shouldSweep = false;

  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) {
      closed = true;
      return;
    }
    const d = snap.data() as PlayDoc;
    if (d.status === 'done') {
      closed = true;
      return;
    }
    if (!d.players.includes(user.uid)) return;

    const now = Date.now();
    const curActive = Array.isArray(d.activePlayers) ? d.activePlayers.filter((p) => d.players.includes(p)) : [];

    if (present) {
      // Do not revive a game whose all-absent grace window already expired.
      if (d.absentClosesAt && now >= d.absentClosesAt && curActive.length === 0) {
        shouldSweep = true;
        return;
      }
      const nextActive = Array.from(new Set([...curActive, user.uid]));
      absentClosesAt = null;
      tx.update(ref, { activePlayers: nextActive, absentClosesAt: null });
    } else {
      const nextActive = curActive.filter((p) => p !== user.uid);
      absentClosesAt = nextActive.length === 0 ? now + ABSENCE_GRACE_MS : null;
      tx.update(ref, { activePlayers: nextActive, absentClosesAt });
    }
  });

  if (shouldSweep) {
    const fresh = (await ref.get()).data() as PlayDoc | undefined;
    if (fresh && (await sweepAbsence(id, fresh))) closed = true;
  }

  return { ok: true, absentClosesAt, closed };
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
  if (d.game === 'asks' || d.game === 'speed') throw new ApiError(400, 'Wrong game');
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

/**
 * Speed: word number `index` is done, solved in `tries` (1–6) or missed (0).
 * Words go in order, and nothing lands after your clock (bonuses included) runs out.
 */
export async function speedStep(user: RequestUser, id: string, index: number, tries: number, guess: unknown) {
  const ref = adminDb.collection(PLAYS).doc(id);
  let over = false;
  const res = await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    mustPlay(d, user.uid);
    if (d.game !== 'speed' || !d.speed) throw new ApiError(400, 'Wrong game');
    if (d.finishedAt[user.uid]) throw new ApiError(409, 'Your round is over', { code: 'finished' });
    const started = d.startedAt[user.uid];
    if (!started) throw new ApiError(409, 'Start the clock first');
    const log = d.speed.log[user.uid] ?? [];
    // A retry of the last word after a dropped reply: already counted.
    if (index < log.length) return { ok: true as const, log };
    if (index !== log.length) throw new ApiError(409, 'Out of order', { code: 'order' });
    const t = Math.round(Number(tries));
    if (!Number.isFinite(t) || t < 0 || t > SPEED_TRIES) throw new ApiError(400, 'Bad move');
    const word = speedWord(d.seed, d.speed.letters, index);
    if (t > 0 && String(guess ?? '').toLowerCase().trim() !== word) throw new ApiError(400, 'That’s not the word', { code: 'not_word' });
    if (Date.now() > speedDeadline(started, d.speed.min, log) + GRACE_MS) {
      tx.update(ref, { [`finishedAt.${user.uid}`]: speedDeadline(started, d.speed.min, log) });
      over = true;
      return { ok: false as const, reason: 'time', log };
    }
    const next = [...log, t];
    const patch: Patch = { [`speed.log.${user.uid}`]: next };
    if (t > 0) patch[`words.${user.uid}`] = [...(d.words[user.uid] ?? []), word];
    tx.update(ref, patch);
    return { ok: true as const, log: next };
  });
  if (over) await maybeFinalize(id);
  return res;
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
    if (d.duel) {
      if (d.duel.phase !== 'play') throw new ApiError(409, 'The secret isn’t picked yet', { code: 'waiting_word' });
      if (d.duel.asker !== user.uid) throw new ApiError(403, 'You’re answering this round', { code: 'not_asker' });
    }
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
    const asker = d.duel ? d.duel.asker : d.players.find((p) => p !== user.uid);
    if (!asker) throw new ApiError(409, 'Nobody to answer yet');
    if (asker === user.uid) throw new ApiError(403, 'You’re asking this round', { code: 'not_chooser' });
    const log = [...(d.qa?.[asker] ?? [])];
    const entry = log[index];
    if (!entry) throw new ApiError(404, 'No such question');
    if (entry.a) return; // already answered; a double tap is harmless
    const allowed = entry.guess ? GUESS_ANSWERS.map((a) => a.id) : QUESTION_ANSWER_IDS;
    if (!allowed.includes(raw as OpenAnswer)) throw new ApiError(400, 'Pick an answer');
    const note = cleanText(rawNote, NOTE_MAX);
    log[index] = { ...entry, a: raw as OpenAnswer, ...(note ? { note } : {}) };
    const patch: Patch = { [`qa.${asker}`]: log };
    done = openSolved(log) || (log.length >= ASK_BUDGET && log.every((l) => l.a));
    if (done && !d.finishedAt[asker]) patch[`finishedAt.${asker}`] = Date.now();
    // Duel: one round between the two of them, so the answerer is done too.
    if (done && d.duel && !d.finishedAt[user.uid]) patch[`finishedAt.${user.uid}`] = Date.now();
    tx.update(ref, patch);
  });
  if (done) await maybeFinalize(id);
}

export async function finishPlay(user: RequestUser, id: string) {
  const { ref, d } = await load(id);
  mustPlay(d, user.uid);
  if (d.duel && d.players.length === 2) {
    // Either side walking away ends the round for both.
    const patch: Patch = {};
    for (const p of d.players) if (!d.finishedAt[p]) patch[`finishedAt.${p}`] = Date.now();
    patch['duel.quitter'] = user.uid;
    await ref.update(patch);
  } else if (!d.finishedAt[user.uid]) await ref.update({ [`finishedAt.${user.uid}`]: Date.now() });
  await maybeFinalize(id);
}

/* ── Anything duel: deciding who asks ─────────────────────────────────── */

async function duelTx(user: RequestUser, id: string, fn: (d: PlayDoc, duel: DuelState) => Patch | null) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    mustPlay(d, user.uid);
    if (!d.duel) throw new ApiError(400, 'Wrong game');
    if (d.players.length < 2) throw new ApiError(409, 'Waiting for your friend to join', { code: 'waiting_player' });
    const patch = fn(d, d.duel);
    if (patch) tx.update(ref, patch);
  });
}

const settle = (d: PlayDoc, chooser: string, by: DuelMethod): Patch => {
  const asker = d.players.find((p) => p !== chooser)!;
  return { 'duel.phase': 'pick', 'duel.chooser': chooser, 'duel.asker': asker, 'duel.decidedBy': by };
};

/** Throw two dice. When both have thrown, the higher total takes the round; a tie is thrown again. */
export async function duelRoll(user: RequestUser, id: string) {
  await duelTx(user, id, (d, duel) => {
    if (duel.phase !== 'decide') throw new ApiError(409, 'Already decided', { code: 'decided' });
    const rolls = [...duel.rolls];
    const last = rolls[rolls.length - 1];
    const open = last && Object.keys(last).length < 2 ? { ...last } : {};
    if (open[user.uid]) throw new ApiError(409, 'Wait for their throw', { code: 'wait_roll' });
    open[user.uid] = [randomInt(1, 7), randomInt(1, 7)];
    if (last && Object.keys(last).length < 2) rolls[rolls.length - 1] = open;
    else rolls.push(open);
    const patch: Patch = { 'duel.rolls': rolls };
    if (Object.keys(open).length === 2) {
      const [a, b] = d.players;
      const sa = open[a][0] + open[a][1];
      const sb = open[b][0] + open[b][1];
      if (sa !== sb) {
        const w = sa > sb ? a : b;
        const wins = { ...duel.wins, [w]: (duel.wins[w] ?? 0) + 1 };
        patch['duel.wins'] = wins;
        if (wins[w] >= DUEL_WINS) Object.assign(patch, settle(d, w, 'dice'));
      }
    }
    return patch;
  });
}

/** Vote for how to decide: dice, or agree on who asks. */
export async function duelMethod(user: RequestUser, id: string, raw: unknown) {
  const m: DuelMethod = raw === 'agree' ? 'agree' : 'dice';
  await duelTx(user, id, (_d, duel) => {
    if (duel.phase !== 'decide') return null;
    const patch: Patch = { [`duel.method.${user.uid}`]: m };
    if (m === 'dice') patch['duel.agree'] = { round: duel.agree.round, picks: {}, last: duel.agree.last ?? null };
    return patch;
  });
}

/** Agree: name who should ask. When both names match, that's settled; otherwise both name again. */
export async function duelAgree(user: RequestUser, id: string, raw: unknown) {
  await duelTx(user, id, (d, duel) => {
    if (duel.phase !== 'decide') return null;
    const both = d.players.every((p) => duel.method[p] === 'agree');
    if (!both) throw new ApiError(409, 'You both need to pick agree', { code: 'not_agreed' });
    const who = String(raw ?? '');
    if (!d.players.includes(who)) throw new ApiError(400, 'Pick one of you');
    const picks = { ...duel.agree.picks, [user.uid]: who };
    if (Object.keys(picks).length < 2) return { 'duel.agree.picks': picks };
    const [a, b] = d.players;
    if (picks[a] === picks[b]) {
      const asker = picks[a];
      return { 'duel.agree.picks': picks, ...settle(d, d.players.find((p) => p !== asker)!, 'agree') };
    }
    return { 'duel.agree': { round: duel.agree.round + 1, picks: {}, last: picks } };
  });
}

/** The chooser writes the secret, and the asking starts. */
export async function duelSecret(user: RequestUser, id: string, raw: unknown) {
  const secret = openSecret(raw);
  await duelTx(user, id, (_d, duel) => {
    if (duel.phase !== 'pick') throw new ApiError(409, 'Not the time to pick', { code: 'not_pick' });
    if (duel.chooser !== user.uid) throw new ApiError(403, 'They’re picking this one', { code: 'not_chooser' });
    return { [`secrets.${duel.asker}`]: secret, 'duel.phase': 'play', [`startedAt.${duel.asker}`]: Date.now() };
  });
}

/**
 * After a round: vote on the table's suggestion to swap roles. Once both have voted
 * the next round opens with both already seated, and this one points at it.
 *   both swap: the answerer asks next
 *   both keep: the same asker goes again
 *   split:     back to the dice
 */
export async function duelNext(user: RequestUser, id: string, raw: unknown) {
  const vote: NextVote = raw === 'keep' ? 'keep' : 'swap';
  const ref = adminDb.collection(PLAYS).doc(id);
  const nextRef = adminDb.collection(PLAYS).doc();
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    mustPlay(d, user.uid);
    if (!d.duel || d.status !== 'done') throw new ApiError(409, 'The round isn’t over', { code: 'not_done' });
    if (d.rematchId) return;
    const votes = { ...(d.next?.votes ?? {}), [user.uid]: vote };
    if (d.players.length < 2 || Object.keys(votes).length < 2) {
      tx.update(ref, { next: { votes } });
      return;
    }
    const [a, b] = d.players;
    const { asker: was, chooser: other } = d.duel;
    const duel = newDuel();
    let outcome: 'swap' | 'keep' | 'dice' = 'dice';
    if (votes[a] === votes[b] && was && other) {
      outcome = votes[a];
      const asker = outcome === 'swap' ? other : was;
      Object.assign(duel, { phase: 'pick', asker, chooser: asker === was ? other : was, decidedBy: 'agree', carried: outcome });
    }
    const doc: PlayDoc = {
      game: d.game,
      style: 'pvp',
      seed: newSeed(),
      bot: null,
      createdBy: d.createdBy,
      players: [...d.players],
      names: { ...d.names },
      invitee: null,
      status: 'live',
      day: today(),
      createdAt: new Date().toISOString(),
      startedAt: {},
      finishedAt: {},
      words: {},
      result: null,
      rematchId: null,
      variant: 'open',
      qa: {},
      secrets: {},
      pendingSecret: null,
      duel,
      round: (d.round ?? 1) + 1,
      next: null,
    };
    tx.set(nextRef, doc);
    tx.update(ref, { next: { votes, outcome }, rematchId: nextRef.id });
  });
}

/** Close out a game once every player has been absent past the grace window. */
async function sweepAbsence(id: string, d: PlayDoc) {
  if (d.status === 'done' || !d.absentClosesAt) return false;
  const active = Array.isArray(d.activePlayers) ? d.activePlayers.filter((p) => d.players.includes(p)) : [];
  if (active.length > 0) {
    await adminDb.collection(PLAYS).doc(id).update({ absentClosesAt: null });
    return false;
  }
  if (Date.now() < d.absentClosesAt) return false;

  const ref = adminDb.collection(PLAYS).doc(id);
  if (d.status === 'open') {
    await ref.update({ status: 'done', absentClosesAt: null });
    return true;
  }
  const patch: Patch = { absentClosesAt: null };
  for (const p of d.players) {
    if (!d.finishedAt[p]) patch[`finishedAt.${p}`] = d.absentClosesAt;
  }
  await ref.update(patch);
  await maybeFinalize(id);
  return true;
}

/** Close out anyone whose clock ran out without saying so (closed tab, lost signal). */
async function sweepClocks(id: string, d: PlayDoc) {
  const secs = secondsOf(d.game);
  const speed = d.game === 'speed' ? d.speed : null;
  if (!secs && !speed) return false;
  const patch: Record<string, number> = {};
  for (const p of d.players) {
    const s = d.startedAt[p];
    if (!s || d.finishedAt[p]) continue;
    const end = speed ? speedDeadline(s, speed.min, speed.log[p] ?? []) : s + secs! * 1000;
    if (Date.now() > end + GRACE_MS) patch[`finishedAt.${p}`] = end;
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

  if (d.duel?.asker && d.duel.chooser) {
    const log = d.qa?.[d.duel.asker] ?? [];
    const solved = openSolved(log);
    const quit = d.duel.quitter;
    scores[d.duel.asker] = openScore(log);
    scores[d.duel.chooser] = solved ? 0 : log.length;
    winner = quit ? humans.find((p) => p !== quit) ?? null : solved ? d.duel.asker : d.duel.chooser;
  } else if (d.duel) {
    // Left before anyone asked: nobody wins.
    for (const p of humans) scores[p] = 0;
    winner = 'draw';
  } else if (d.game === 'speed') {
    for (const p of humans) scores[p] = speedSolved(d.speed?.log[p] ?? []);
  } else if (d.variant === 'open') {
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

  if (d.style === 'pvp' && d.game === 'speed') {
    // Most solved; on a tie, fewer guesses spent on them.
    const [a, b] = humans;
    const ta = speedTries(d.speed?.log[a] ?? []);
    const tb = speedTries(d.speed?.log[b] ?? []);
    winner = scores[a] !== scores[b] ? (scores[a] > scores[b] ? a : b) : ta !== tb ? (ta < tb ? a : b) : 'draw';
  } else if (d.style === 'pvp' && !d.duel) {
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
      // Anything keeps its own score, apart from the letters game.
      mode: d.duel ? 'anything' : d.game,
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
  if (d.status !== 'done' && (await sweepAbsence(id, d))) {
    d = (await load(id)).d;
  }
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
    iWrote: open
      ? d.duel
        ? d.duel.chooser === uid && d.duel.asker
          ? (d.secrets?.[d.duel.asker] ?? null)
          : null
        : ((other ? d.secrets?.[other] : null) ?? (d.createdBy === uid ? d.pendingSecret : null) ?? null)
      : null,
    /** Anything duel: the table state (dice, votes, who asks). No secrets in it. */
    duel: d.duel ?? null,
    style: d.style,
    seed: d.seed,
    bot: d.bot,
    createdBy: d.createdBy,
    players: d.players,
    names: d.names,
    invitee: d.invitee,
    status: d.status,
    absentClosesAt: d.absentClosesAt ?? null,
    createdAt: d.createdAt,
    startedAt: d.startedAt,
    finishedAt: d.finishedAt,
    words,
    counts,
    log,
    needsWordFromMe: d.game === 'asks' && d.style === 'pvp' && !d.duel && d.status === 'open' && !d.players.includes(uid),
    // In an open round, the asker's own secret stays hidden until the end like any other.
    waitingForWord: d.game === 'asks' && d.style === 'pvp' && !d.duel && d.players.includes(uid) && !d.secrets?.[uid],
    secret: done ? (d.style === 'coop' ? d.secrets?.[TEAM] : d.secrets?.[uid]) ?? null : null,
    theirSecret: done && d.style === 'pvp' ? Object.fromEntries(Object.entries(d.secrets ?? {})) : null,
    result: d.result ?? null,
    rematchId: d.rematchId ?? null,
    round: d.round ?? 1,
    next: d.next ?? null,
    /** Speed versus: clock, letters, and each log (tries per word; no words in it). */
    speed: d.speed ?? null,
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
    speed: d.speed ? { min: d.speed.min, letters: d.speed.letters, ...(d.speed.difficulty ? { difficulty: d.speed.difficulty } : {}) } : null,
  });
  await ref.update({ rematchId: newId });
  return newId;
}
