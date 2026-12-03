/**
 * Head-to-head records for each pair of players, per game.
 *   pvp:  running score (wins each, draws) and today's score
 *   coop: games together, best team score, and today's games and best
 * One document per pair: pairs/{uidA}__{uidB} with the ids sorted.
 */
import { adminDb } from '@/lib/firebase-admin';

export const PAIRS = 'pairs';
export const pairId = (a: string, b: string) => [a, b].sort().join('__');
const today = () => new Date().toISOString().slice(0, 10);
/** A sitting: games with no gap longer than this between them. */
export const SESSION_GAP_MS = 2 * 60 * 60 * 1000;

export interface VersusRecord {
  wins: Record<string, number>;
  draws: number;
  day: { date: string; wins: Record<string, number>; draws: number };
  /** This sitting: since the last gap of two hours or more. */
  session?: { start: number; last: number; wins: Record<string, number>; draws: number };
}
export interface CoopRecord {
  games: number;
  best: number;
  day: { date: string; games: number; best: number };
  session?: { start: number; last: number; games: number; best: number };
}
export interface PairDoc {
  players: string[];
  updatedAt: string;
  versus?: Record<string, VersusRecord>;
  coop?: Record<string, CoopRecord>;
}

export async function recordPair(input: {
  a: string;
  b: string;
  /** 'classic' for the guessing grid, or a word game id */
  mode: string;
  kind: 'pvp' | 'coop';
  winner?: string | 'draw' | null;
  teamScore?: number;
}) {
  const { a, b, mode, kind } = input;
  if (!a || !b || a === b) return;
  const ref = adminDb.collection(PAIRS).doc(pairId(a, b));
  const date = today();
  const now = Date.now();
  await adminDb.runTransaction(async (tx) => {
    const cur = ((await tx.get(ref)).data() as PairDoc | undefined) ?? { players: [a, b].sort(), updatedAt: '' };
    if (kind === 'pvp') {
      const r: VersusRecord = cur.versus?.[mode] ?? { wins: {}, draws: 0, day: { date, wins: {}, draws: 0 } };
      r.wins = r.wins ?? {};
      r.draws = r.draws ?? 0;
      if (!r.day || r.day.date !== date) r.day = { date, wins: {}, draws: 0 };
      r.day.wins = r.day.wins ?? {};
      r.day.draws = r.day.draws ?? 0;
      if (!r.session || now - r.session.last > SESSION_GAP_MS) r.session = { start: now, last: now, wins: {}, draws: 0 };
      r.session.wins = r.session.wins ?? {};
      r.session.draws = r.session.draws ?? 0;
      r.session.last = now;
      if (input.winner === 'draw' || !input.winner) {
        r.draws += 1;
        r.day.draws += 1;
        r.session.draws += 1;
      } else {
        r.wins[input.winner] = (r.wins[input.winner] ?? 0) + 1;
        r.day.wins[input.winner] = (r.day.wins[input.winner] ?? 0) + 1;
        r.session.wins[input.winner] = (r.session.wins[input.winner] ?? 0) + 1;
      }
      cur.versus = { ...(cur.versus ?? {}), [mode]: r };
    } else {
      const s = input.teamScore ?? 0;
      const r: CoopRecord = cur.coop?.[mode] ?? { games: 0, best: 0, day: { date, games: 0, best: 0 } };
      if (!r.day || r.day.date !== date) r.day = { date, games: 0, best: 0 };
      if (!r.session || now - r.session.last > SESSION_GAP_MS) r.session = { start: now, last: now, games: 0, best: 0 };
      r.session.last = now;
      r.session.games += 1;
      r.session.best = Math.max(r.session.best, s);
      r.games += 1;
      r.best = Math.max(r.best, s);
      r.day.games += 1;
      r.day.best = Math.max(r.day.best, s);
      cur.coop = { ...(cur.coop ?? {}), [mode]: r };
    }
    cur.updatedAt = new Date().toISOString();
    tx.set(ref, cur);
  });
}

/** Day blocks from earlier days read as zero, and so do sittings that have gone cold. */
function freshen(doc: PairDoc): PairDoc {
  const date = today();
  const cold = (s?: { last: number }) => !s || Date.now() - s.last > SESSION_GAP_MS;
  for (const r of Object.values(doc.versus ?? {})) {
    if (!r) continue;
    r.wins = r.wins ?? {};
    r.draws = r.draws ?? 0;
    if (!r.day || r.day.date !== date) r.day = { date, wins: {}, draws: 0 };
    else {
      r.day.wins = r.day.wins ?? {};
      r.day.draws = r.day.draws ?? 0;
    }
    if (cold(r.session)) delete r.session;
    else if (r.session) {
      r.session.wins = r.session.wins ?? {};
      r.session.draws = r.session.draws ?? 0;
    }
  }
  for (const r of Object.values(doc.coop ?? {})) {
    if (!r) continue;
    if (!r.day || r.day.date !== date) r.day = { date, games: 0, best: 0 };
    if (cold(r.session)) delete r.session;
  }
  return doc;
}

export async function readPair(a: string, b: string): Promise<PairDoc | null> {
  const snap = await adminDb.collection(PAIRS).doc(pairId(a, b)).get();
  return snap.exists ? freshen(snap.data() as PairDoc) : null;
}

export async function listPairs(uid: string): Promise<PairDoc[]> {
  const snap = await adminDb.collection(PAIRS).where('players', 'array-contains', uid).limit(100).get();
  return snap.docs.map((d) => freshen(d.data() as PairDoc));
}

/**
 * The classic guessing grid: record a finished two-player match once.
 * Ranked and casual versus both count; co-op counts as a shared game.
 */
export async function recordClassicGame(callerUid: string, gameId: string) {
  const ref = adminDb.collection('games').doc(gameId);
  const g = (await ref.get()).data() as
    | {
        players?: string[];
        status?: string;
        multiplayerMode?: string;
        winnerId?: string | null;
        matchState?: { matchWinnerId?: string | null; scores?: Record<string, number>; isMatchOver?: boolean };
        pairRecorded?: boolean;
        guesses?: unknown[];
      }
    | undefined;
  if (!g || !g.players?.includes(callerUid)) return { recorded: false };
  if (g.status !== 'completed' || g.pairRecorded || g.players.length !== 2) return { recorded: false };
  const claimed = await adminDb.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).data() as { pairRecorded?: boolean } | undefined;
    if (cur?.pairRecorded) return false;
    tx.update(ref, { pairRecorded: true });
    return true;
  });
  if (!claimed) return { recorded: false };
  const [a, b] = g.players;
  if (g.multiplayerMode === 'co-op') {
    const solved = Boolean(g.winnerId);
    await recordPair({ a, b, mode: 'classic', kind: 'coop', teamScore: solved ? Math.max(1, 7 - (g.guesses?.length ?? 6)) : 0 });
  } else {
    const w = g.matchState?.matchWinnerId ?? g.winnerId ?? null;
    await recordPair({ a, b, mode: 'classic', kind: 'pvp', winner: w && g.players.includes(w) ? w : 'draw' });
  }
  return { recorded: true };
}
