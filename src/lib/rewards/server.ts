
import { createHash } from 'crypto';
import { FieldValue, type Transaction } from 'firebase-admin/firestore';

import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { ApiError } from '@/lib/social/errors';
import {
  CATALOG,
  CATALOG_BY_ID,
  DEFAULT_EQUIPPED,
  FREE_ITEMS,
  levelForXp,
  levelUpCoins,
  type ClaimResult,
  type RewardsState,
  type Slot,
} from '@/lib/rewards/catalog';
import {
  isCustomizableItem,
  normalizeCustomColorsMap,
  normalizePatternColors,
  type PatternColors,
} from '@/lib/rewards/palettes';
import { evaluatePack, PACK_BY_ID } from '@/lib/rewards/packs';
import { eloDelta, START_RATING } from '@/lib/ranked/elo';
import { ACHIEVEMENT_BY_ID, applyCounts, earnedFrom, EMPTY_COUNTS, type Counts } from '@/lib/rewards/achievements';
import {
  applyEventCounts,
  getActiveSeasonalEvents,
  stageProgress,
  type EventCounts,
} from '@/lib/rewards/events';
import { openSolved, type OpenQ } from '@/lib/play/modes';
import { asksSolved, type AskAnswer } from '@/lib/play/engine';

/**
 * Rewards and ratings live in collections only the admin SDK can write
 * (`rewards`, `rewardClaims`, `ratings`, `rankedResults`): Firestore rules deny
 * client access by default, so balances can't be edited from the browser.
 * Every grant is a transaction keyed by its source, so retries never double-pay.
 */

const REWARDS = 'rewards';
const CLAIMS = 'rewardClaims';
const RATINGS = 'ratings';
const RANKED_RESULTS = 'rankedResults';

type RewardsDoc = {
  xp?: number;
  coins?: number;
  owned?: string[];
  equipped?: Partial<Record<Slot, string>>;
  customColors?: Record<string, PatternColors>;
  speedClaims?: { day: string; count: number };
  counts?: Partial<Counts>;
  achievements?: string[];
  eventProgress?: Record<string, EventCounts>;
};

type RatingDoc = {
  elo: number;
  peak: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  username?: string | null;
};

/** Secret codes, stored as SHA-256 so the plain text never ships anywhere. */
const SECRET_CODES: Record<string, string[]> = {
  // "teamo"
  'dc71e742d453ba0320f5797cf44f181b8e946cb48a59baa090c740c6f72b338b': ['theme:teamo', 'frame:hearts', 'tiles:teamo', 'keys:teamo', 'banner:hearts'],
};

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

const today = () => new Date().toISOString().slice(0, 10);

/** Developer accounts with every style in the catalog unlocked automatically. */
const DEV_ACCOUNT_EMAILS = new Set(['jimsym.dev@gmail.com']);
const ALL_CATALOG_IDS = CATALOG.map((i) => i.id);
const devUidCache = new Map<string, boolean>();

export function isDevEmail(email?: string | null): boolean {
  if (!email) return false;
  return DEV_ACCOUNT_EMAILS.has(email.trim().toLowerCase());
}

async function isDevUid(uid: string, hintEmail?: string | null): Promise<boolean> {
  if (hintEmail) {
    const dev = isDevEmail(hintEmail);
    devUidCache.set(uid, dev);
    return dev;
  }
  const cached = devUidCache.get(uid);
  if (cached !== undefined) return cached;
  try {
    const authUser = await adminAuth.getUser(uid);
    const dev = isDevEmail(authUser.email);
    devUidCache.set(uid, dev);
    return dev;
  } catch {
    try {
      const snap = await adminDb.collection('profiles').doc(uid).get();
      const email = (snap.data() as { email?: string | null } | undefined)?.email ?? null;
      const dev = isDevEmail(email);
      devUidCache.set(uid, dev);
      return dev;
    } catch {
      return false;
    }
  }
}

function unlockedBy(level: number, peak: number, achievements: string[]) {
  return CATALOG.filter(
    (i) => (i.level && level >= i.level) || (i.elo && peak >= i.elo) || (i.achievement && achievements.includes(i.achievement))
  ).map((i) => i.id);
}

function publicCosmetics(equipped: Record<Slot, string>, customColors: Record<string, PatternColors>) {
  return {
    ...equipped,
    frameColors: customColors[`frame:${equipped.frame}`] ?? null,
    bannerColors: customColors[`banner:${equipped.banner}`] ?? null,
  };
}

function toState(r: RewardsDoc, rating: RatingDoc | null, isDev = false): RewardsState {
  const xp = r.xp ?? 0;
  const level = levelForXp(xp);
  const achievements = r.achievements ?? [];
  const owned = isDev
    ? ALL_CATALOG_IDS
    : Array.from(new Set([...FREE_ITEMS, ...(r.owned ?? []), ...unlockedBy(level, rating?.peak ?? 0, achievements)]));
  const equipped = { ...DEFAULT_EQUIPPED, ...(r.equipped ?? {}) };
  (Object.keys(equipped) as Slot[]).forEach((slot) => {
    if (!owned.includes(`${slot}:${equipped[slot]}`)) equipped[slot] = DEFAULT_EQUIPPED[slot];
  });
  const customColors = normalizeCustomColorsMap(r.customColors);
  return {
    xp,
    coins: r.coins ?? 0,
    level,
    owned,
    equipped,
    customColors,
    rating: rating
      ? { elo: rating.elo, peak: rating.peak, games: rating.games, wins: rating.wins, losses: rating.losses, draws: rating.draws }
      : null,
    counts: { ...EMPTY_COUNTS, ...(r.counts ?? {}) },
    achievements,
    eventProgress: r.eventProgress ?? {},
    ...(isDev ? { isDev: true } : {}),
  };
}

export async function getRewardsState(uid: string, email?: string | null): Promise<RewardsState> {
  const [r, rating, isDev] = await Promise.all([
    adminDb.collection(REWARDS).doc(uid).get(),
    adminDb.collection(RATINGS).doc(uid).get(),
    isDevUid(uid, email),
  ]);
  return toState((r.data() as RewardsDoc) ?? {}, rating.exists ? (rating.data() as RatingDoc) : null, isDev);
}

/** Grant inside a transaction; returns the claim summary. */
async function grant(
  tx: Transaction,
  uid: string,
  claimId: string,
  amount: { xp: number; coins: number },
  meta: Record<string, unknown>,
  extra?: (doc: RewardsDoc) => Partial<RewardsDoc>,
  /** Counter changes from this claim; new achievements follow from them. */
  delta?: Partial<Counts>,
  /** Seasonal event counter changes applied to every currently active holiday event. */
  eventDelta?: Partial<EventCounts>
): Promise<ClaimResult> {
  const rewardsRef = adminDb.collection(REWARDS).doc(uid);
  const claimRef = adminDb.collection(CLAIMS).doc(claimId);
  const ratingRef = adminDb.collection(RATINGS).doc(uid);
  const [rSnap, cSnap, ratingSnap, isDev] = await Promise.all([
    tx.get(rewardsRef),
    tx.get(claimRef),
    tx.get(ratingRef),
    isDevUid(uid),
  ]);
  const current = (rSnap.data() as RewardsDoc) ?? {};
  const rating = ratingSnap.exists ? (ratingSnap.data() as RatingDoc) : null;
  const before = toState(current, rating, isDev);
  if (cSnap.exists) {
    return { xp: 0, coins: 0, level: before.level, levelUp: null, unlocked: [], state: before, alreadyClaimed: true };
  }
  const counts = delta ? applyCounts(current.counts, delta) : { ...EMPTY_COUNTS, ...(current.counts ?? {}) };
  const had = current.achievements ?? [];
  const achieved = earnedFrom(counts).filter((id) => !had.includes(id));
  const nextXp = (current.xp ?? 0) + amount.xp;
  const nextLevel = levelForXp(nextXp);
  // Bonus coins for every new level crossed and every newly earned achievement.
  let levelBonus = 0;
  for (let lvl = before.level + 1; lvl <= nextLevel; lvl += 1) {
    levelBonus += levelUpCoins(lvl);
  }
  const achievementBonus = achieved.reduce((sum, id) => sum + (ACHIEVEMENT_BY_ID.get(id)?.coins ?? 0), 0);

  // Advance any currently active annual seasonal holiday events & unlock cleared stage rewards.
  const nextEventProgress: Record<string, EventCounts> = { ...(current.eventProgress ?? {}) };
  const nextOwned = [...(current.owned ?? [])];
  let eventBonus = 0;
  if (eventDelta) {
    const activeEvents = getActiveSeasonalEvents();
    for (const { event, status } of activeEvents) {
      const updatedCounts = applyEventCounts(nextEventProgress[status.seasonKey], eventDelta);
      nextEventProgress[status.seasonKey] = updatedCounts;
      for (const stage of event.stages) {
        if (stageProgress(stage, updatedCounts).done) {
          const rewardsToGrant = stage.bonusRewardId ? [stage.rewardId, stage.bonusRewardId] : [stage.rewardId];
          let grantedNew = false;
          for (const rid of rewardsToGrant) {
            if (!nextOwned.includes(rid)) {
              nextOwned.push(rid);
              grantedNew = true;
            }
          }
          if (grantedNew) eventBonus += stage.coins;
        }
      }
    }
  }

  const totalCoins = amount.coins + levelBonus + achievementBonus + eventBonus;

  const next: RewardsDoc = {
    ...current,
    xp: nextXp,
    coins: (current.coins ?? 0) + totalCoins,
    owned: nextOwned,
    ...(extra ? extra(current) : {}),
    counts,
    achievements: [...had, ...achieved],
    eventProgress: nextEventProgress,
  };
  tx.set(rewardsRef, { ...next, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  tx.set(claimRef, {
    uid,
    xp: amount.xp,
    coins: totalCoins,
    baseCoins: amount.coins,
    levelBonus,
    achievementBonus,
    eventBonus,
    ...meta,
    createdAt: FieldValue.serverTimestamp(),
  });
  const after = toState(next, rating, isDev);
  const unlocked = after.owned.filter((id) => !before.owned.includes(id)).map((id) => CATALOG_BY_ID.get(id)?.name ?? id);
  return {
    xp: amount.xp,
    coins: totalCoins,
    level: after.level,
    levelUp: after.level > before.level ? after.level : null,
    unlocked,
    achieved: achieved.map((id) => ACHIEVEMENT_BY_ID.get(id)?.name ?? id),
    state: after,
  };
}

type GameData = {
  status?: string;
  gameType?: string;
  multiplayerMode?: string | null;
  players?: string[];
  winnerId?: string | null;
  guesses?: unknown[];
  maxAttempts?: number;
  ranked?: boolean;
  roundsSetting?: number;
  matchState?: { isMatchOver?: boolean; matchWinnerId?: string | null; scores?: Record<string, number> } | null;
};

/** Reward for a finished game, computed from the server's copy of it. */
export async function claimGame(uid: string, gameId: string): Promise<ClaimResult> {
  return adminDb.runTransaction(async (tx) => {
    const g = (await tx.get(adminDb.collection('games').doc(gameId))).data() as GameData | undefined;
    if (!g) throw new ApiError(404, 'Game not found');
    if (g.status !== 'completed') throw new ApiError(409, 'Game is still running');
    if (!g.players?.includes(uid)) throw new ApiError(403, 'Not a player in this game');

    const coop = g.multiplayerMode === 'co-op';
    const winner = g.matchState?.matchWinnerId ?? g.winnerId ?? null;
    const won = coop ? Boolean(g.winnerId) : winner === uid;
    const draw = !winner && g.gameType === 'multiplayer' && !coop;
    const tries = g.guesses?.length ?? 0;
    const spare = Math.max(0, (g.maxAttempts ?? 6) - tries);
    const roundsWon = g.matchState?.scores?.[uid] ?? 0;

    let xp = won ? 28 + spare * 5 : draw ? 16 : 10;
    let coins = won ? 10 + spare * 2 : draw ? 6 : 4;
    if (g.gameType === 'multiplayer') {
      xp += 8 + roundsWon * 8;
      coins += 3 + roundsWon * 3;
    }
    if (g.ranked) {
      xp += won ? 16 : 6;
      coins += won ? 8 : 3;
    }
    const versus = g.gameType === 'multiplayer' && !coop;
    return grant(
      tx,
      uid,
      `${uid}_game_${gameId}`,
      { xp, coins },
      { source: 'game', gameId, won },
      undefined,
      {
        games: 1,
        wins: won ? 1 : 0,
        versusWins: versus && won ? 1 : 0,
        coop: coop ? 1 : 0,
      },
      {
        games: 1,
        wins: won ? 1 : 0,
        cleanWins: won && tries > 0 && tries <= 4 ? 1 : 0,
        multiWins: (versus || coop) && won ? 1 : 0,
        sharpWins: g.ranked && won ? 1 : 0,
      }
    );
  });
}

/** Daily: one claim per date. Won or not is read from the stored daily history. */
export async function claimDaily(uid: string, date: string): Promise<ClaimResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ApiError(400, 'Bad date');
  const todayStr = today();
  if (date !== todayStr) throw new ApiError(409, 'Only today’s word can be claimed');
  return adminDb.runTransaction(async (tx) => {
    const p = (await tx.get(adminDb.collection('profiles').doc(uid))).data() as
      | { daily?: { history?: Record<string, { result?: string; solved?: boolean; guesses?: number }>; streak?: number } }
      | undefined;
    const entry = p?.daily?.history?.[date];
    if (!entry) throw new ApiError(409, 'Play today’s word first');
    const won = entry.result === 'won' || entry.solved === true;
    const streak = Math.min(30, p?.daily?.streak ?? 0);
    const spare = Math.max(0, 6 - (entry.guesses ?? 6));
    const xp = won ? 45 + spare * 6 + streak : 15;
    const coins = won ? 18 + Math.min(12, Math.floor(streak / 2)) : 6;
    return grant(
      tx,
      uid,
      `${uid}_daily_${date}`,
      { xp, coins },
      { source: 'daily', date, won },
      undefined,
      {
        daily: won ? 1 : 0,
        streak: p?.daily?.streak ?? 0,
      },
      {
        games: 1,
        wins: won ? 1 : 0,
        daily: won ? 1 : 0,
        cleanWins: won && (entry.guesses ?? 6) <= 4 ? 1 : 0,
      }
    );
  });
}

/** Speed Edition: score is client-reported, so it is capped and rate-limited. */
export async function claimSpeed(uid: string, runId: string, solved: number, best: number, minutes = 2): Promise<ClaimResult> {
  if (!/^[a-z0-9-]{8,64}$/i.test(runId)) throw new ApiError(400, 'Bad run id');
  // Longer clocks are easier: count the run as if it were played on two minutes.
  const mins = Math.max(1, Math.min(7, Number.isFinite(minutes) ? minutes : 2));
  const words = Math.max(0, Math.min(25, Math.floor((solved * 2) / mins)));
  const xp = Math.min(90, 10 + words * 7 + Math.min(10, Math.floor(best)) * 2);
  const coins = Math.min(28, 3 + words * 2);
  const day = today();
  return adminDb.runTransaction(async (tx) => {
    const r = (await tx.get(adminDb.collection(REWARDS).doc(uid))).data() as RewardsDoc | undefined;
    const used = r?.speedClaims?.day === day ? r.speedClaims.count : 0;
    // After 12 rewarded runs a day, further runs still count for the board but pay only XP crumbs.
    const factor = used >= 12 ? 0.1 : 1;
    return grant(
      tx,
      uid,
      `${uid}_speed_${runId}`,
      { xp: Math.round(xp * factor), coins: Math.round(coins * factor) },
      { source: 'speed', solved: words, best },
      () => ({ speedClaims: { day, count: used + 1 } }),
      { speedBest: words },
      { games: 1, wins: words >= 5 ? 1 : 0, speedBest: words, speedTotal: words }
    );
  });
}

type PlayData = {
  game?: string;
  style?: string;
  bot?: string | null;
  variant?: string;
  players?: string[];
  status?: string;
  words?: Record<string, string[]>;
  log?: Record<string, AskAnswer[]>;
  qa?: Record<string, OpenQ[]>;
  speed?: { min?: number } | null;
  result?: { scores?: Record<string, number>; winner?: string | null } | null;
};

/** Reward for a finished Rack, Trail, Splice or Twenty-One, read from the server's copy. */
export async function claimPlay(uid: string, playId: string): Promise<ClaimResult> {
  return adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(adminDb.collection('plays').doc(playId))).data() as PlayData | undefined;
    if (!d) throw new ApiError(404, 'Game not found');
    if (d.status !== 'done') throw new ApiError(409, 'Game is still running');
    if (!d.players?.includes(uid)) throw new ApiError(403, 'Not a player in this game');

    const versus = d.style === 'pvp' || d.style === 'bot';
    const coop = d.style === 'coop';
    const won = versus && d.result?.winner === uid;
    const draw = versus && d.result?.winner === 'draw';
    const score = d.result?.scores?.[uid] ?? 0;
    const asks = d.game === 'asks';
    const open = d.variant === 'open';
    const speedWordsNorm =
      d.game === 'speed' ? Math.max(0, Math.min(25, Math.floor((score * 2) / Math.max(1, Math.min(4, Math.round(d.speed?.min ?? 3)))))) : 0;
    // Timed games score in hundreds, Twenty-One in questions left (0–21).
    // Speed versus scores in words solved, normalised to a 2-minute clock like solo Speed.
    // In Anything duels, credit the chooser for questions answered even if the asker guesses it.
    const openTurns = open ? Math.max(0, ...Object.values(d.qa ?? {}).map((l) => l.length)) : 0;
    const effort = asks
      ? Math.min(60, Math.max(score * 3, open ? Math.min(30, openTurns * 2) : 0))
      : d.game === 'speed'
        ? Math.min(60, speedWordsNorm * 5)
        : Math.min(60, Math.round(score / 200));
    const xp = Math.min(100, 14 + effort + (won ? 20 : draw ? 10 : coop ? 12 : 0));
    const coins = Math.min(30, 5 + Math.floor(effort / 3) + (won ? 7 : draw ? 3 : coop ? 5 : 0));

    const words = d.words?.[uid] ?? [];
    const coopKey = coop ? 'team' : uid;
    const log = d.log?.[coopKey] ?? [];
    const qa = d.qa?.[uid] ?? [];
    const solvedIn = open ? (openSolved(qa) ? qa.length : 0) : asks && asksSolved(log) ? log.length : 0;
    const longestWord = words.reduce((m, w) => Math.max(m, w.length), 0);
    return grant(
      tx,
      uid,
      `${uid}_play_${playId}`,
      { xp, coins },
      { source: 'play', playId, won },
      undefined,
      {
        words: 1,
        wordWins: won ? 1 : 0,
        sharpWins: won && d.style === 'bot' && d.bot === 'sharp' ? 1 : 0,
        coop: coop ? 1 : 0,
        longest: longestWord,
        mindReader: !open && solvedIn ? solvedIn : 0,
        openSolved: open && solvedIn ? 1 : 0,
        speedBest: speedWordsNorm,
      },
      {
        games: 1,
        wins: won || coop ? 1 : 0,
        multiWins: (versus && won) || coop ? 1 : 0,
        sharpWins: won && d.style === 'bot' && d.bot === 'sharp' ? 1 : 0,
        longest: longestWord,
        speedBest: speedWordsNorm,
        speedTotal: speedWordsNorm,
      }
    );
  });
}

export async function buyItem(uid: string, itemId: string, email?: string | null): Promise<RewardsState> {
  const item = CATALOG_BY_ID.get(itemId);
  if (!item || !item.price) throw new ApiError(400, 'That item is not for sale');
  const isDev = await isDevUid(uid, email);
  return adminDb.runTransaction(async (tx) => {
    const ref = adminDb.collection(REWARDS).doc(uid);
    const [snap, ratingSnap] = await Promise.all([tx.get(ref), tx.get(adminDb.collection(RATINGS).doc(uid))]);
    const r = (snap.data() as RewardsDoc) ?? {};
    const rating = ratingSnap.exists ? (ratingSnap.data() as RatingDoc) : null;
    if (toState(r, rating, isDev).owned.includes(itemId)) return toState(r, rating, isDev);
    if ((r.coins ?? 0) < item.price!) throw new ApiError(402, 'Not enough coins');
    const next = { ...r, coins: (r.coins ?? 0) - item.price!, owned: [...(r.owned ?? []), itemId] };
    tx.set(ref, { coins: next.coins, owned: next.owned, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return toState(next, rating, isDev);
  });
}

export async function buyPack(uid: string, packId: string, email?: string | null): Promise<RewardsState> {
  const pack = PACK_BY_ID.get(packId);
  if (!pack) throw new ApiError(400, 'Unknown pack');
  const isDev = await isDevUid(uid, email);
  return adminDb.runTransaction(async (tx) => {
    const ref = adminDb.collection(REWARDS).doc(uid);
    const [snap, ratingSnap] = await Promise.all([tx.get(ref), tx.get(adminDb.collection(RATINGS).doc(uid))]);
    const r = (snap.data() as RewardsDoc) ?? {};
    const rating = ratingSnap.exists ? (ratingSnap.data() as RatingDoc) : null;
    const current = toState(r, rating, isDev);
    const status = evaluatePack(pack, current.owned);
    if (status.buyableMissing.length === 0) return current;
    if ((r.coins ?? 0) < status.bundlePrice) throw new ApiError(402, 'Not enough coins');
    const newlyOwned = status.buyableMissing.map((i) => i.id);
    const owned = Array.from(new Set([...(r.owned ?? []), ...newlyOwned]));
    const coins = (r.coins ?? 0) - status.bundlePrice;
    const next = { ...r, coins, owned };
    tx.set(ref, { coins, owned, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return toState(next, rating, isDev);
  });
}

export async function equipItem(uid: string, itemId: string, email?: string | null): Promise<RewardsState> {
  const item = CATALOG_BY_ID.get(itemId);
  if (!item) throw new ApiError(400, 'Unknown item');
  const state = await getRewardsState(uid, email);
  if (!state.owned.includes(itemId)) throw new ApiError(403, 'Unlock it first');
  const equipped = { ...state.equipped, [item.slot]: item.key };
  const batch = adminDb.batch();
  batch.set(adminDb.collection(REWARDS).doc(uid), { equipped, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  // Mirror to the public profile so every player sees your frame, banner and custom inks.
  batch.set(adminDb.collection('profiles').doc(uid), { cosmetics: publicCosmetics(equipped, state.customColors) }, { merge: true });
  await batch.commit();
  return { ...state, equipped };
}

export async function equipPack(uid: string, packId: string, email?: string | null): Promise<RewardsState> {
  const pack = PACK_BY_ID.get(packId);
  if (!pack) throw new ApiError(400, 'Unknown pack');
  const state = await getRewardsState(uid, email);
  const status = evaluatePack(pack, state.owned);
  if (status.ownedItems.length === 0) throw new ApiError(403, 'Unlock items in this pack first');
  const equipped = { ...state.equipped };
  for (const item of status.ownedItems) {
    equipped[item.slot] = item.key;
  }
  const batch = adminDb.batch();
  batch.set(adminDb.collection(REWARDS).doc(uid), { equipped, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  batch.set(adminDb.collection('profiles').doc(uid), { cosmetics: publicCosmetics(equipped, state.customColors) }, { merge: true });
  await batch.commit();
  return { ...state, equipped };
}

export async function customizeItem(uid: string, itemId: string, colors: PatternColors | null, email?: string | null): Promise<RewardsState> {
  const item = CATALOG_BY_ID.get(itemId);
  if (!item) throw new ApiError(400, 'Unknown item');
  if (!isCustomizableItem(item.slot, item.key)) throw new ApiError(400, 'That item cannot be recoloured');
  const normalized = colors === null ? null : normalizePatternColors(colors);
  if (colors !== null && !normalized) throw new ApiError(400, 'Pick two valid hex colours');
  const isDev = await isDevUid(uid, email);

  return adminDb.runTransaction(async (tx) => {
    const rewardsRef = adminDb.collection(REWARDS).doc(uid);
    const ratingRef = adminDb.collection(RATINGS).doc(uid);
    const [rSnap, ratingSnap] = await Promise.all([tx.get(rewardsRef), tx.get(ratingRef)]);
    const r = (rSnap.data() as RewardsDoc) ?? {};
    const rating = ratingSnap.exists ? (ratingSnap.data() as RatingDoc) : null;
    const state = toState(r, rating, isDev);
    if (!state.owned.includes(itemId)) throw new ApiError(403, 'Unlock it first');

    const nextColors = { ...state.customColors };
    if (normalized) nextColors[itemId] = normalized;
    else delete nextColors[itemId];

    const nextDoc: RewardsDoc = { ...r, customColors: nextColors };
    tx.set(rewardsRef, { ...nextDoc, updatedAt: FieldValue.serverTimestamp() });
    if (state.equipped[item.slot] === item.key) {
      tx.set(
        adminDb.collection('profiles').doc(uid),
        { cosmetics: publicCosmetics(state.equipped, nextColors) },
        { merge: true }
      );
    }
    return toState(nextDoc, rating, isDev);
  });
}

export async function redeemCode(uid: string, code: string, email?: string | null): Promise<{ state: RewardsState; unlocked: string[] }> {
  const items = SECRET_CODES[sha256(code.trim().toLowerCase())];
  if (!items) throw new ApiError(404, 'That code doesn’t match anything');
  const isDev = await isDevUid(uid, email);
  return adminDb.runTransaction(async (tx) => {
    const ref = adminDb.collection(REWARDS).doc(uid);
    const [snap, ratingSnap] = await Promise.all([tx.get(ref), tx.get(adminDb.collection(RATINGS).doc(uid))]);
    const r = (snap.data() as RewardsDoc) ?? {};
    const rating = ratingSnap.exists ? (ratingSnap.data() as RatingDoc) : null;
    const owned = Array.from(new Set([...(r.owned ?? []), ...items]));
    const first = items[0];
    const item = CATALOG_BY_ID.get(first)!;
    const equipped = { ...DEFAULT_EQUIPPED, ...(r.equipped ?? {}), [item.slot]: item.key };
    const customColors = normalizeCustomColorsMap(r.customColors);
    tx.set(ref, { owned, equipped, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.set(adminDb.collection('profiles').doc(uid), { cosmetics: publicCosmetics(equipped, customColors) }, { merge: true });
    const newly = items.filter((id) => !(r.owned ?? []).includes(id));
    return { state: toState({ ...r, owned, equipped }, rating, isDev), unlocked: newly.map((id) => CATALOG_BY_ID.get(id)?.name ?? id) };
  });
}

/* ───────────────────────────── Ranked ───────────────────────────── */

export async function getRatings(uids: string[]) {
  const ids = Array.from(new Set(uids)).slice(0, 10);
  const snaps = await Promise.all(ids.map((id) => adminDb.collection(RATINGS).doc(id).get()));
  return Object.fromEntries(snaps.map((s, i) => [ids[i], s.exists ? (s.data() as RatingDoc).elo : START_RATING]));
}

/**
 * Settle a finished ranked match once (idempotent: keyed by game id).
 * Either player may call it; the outcome is read from the game document.
 */
export async function settleRanked(callerUid: string, gameId: string) {
  return adminDb.runTransaction(async (tx) => {
    const resultRef = adminDb.collection(RANKED_RESULTS).doc(gameId);
    const gameRef = adminDb.collection('games').doc(gameId);
    const [resultSnap, gameSnap] = await Promise.all([tx.get(resultRef), tx.get(gameRef)]);
    if (resultSnap.exists) return resultSnap.data() as { deltas: Record<string, number>; after: Record<string, number> };
    const g = gameSnap.data() as GameData | undefined;
    if (!g) throw new ApiError(404, 'Game not found');
    if (!g.ranked) throw new ApiError(400, 'Not a ranked game');
    if (g.multiplayerMode === 'co-op' || g.gameType !== 'multiplayer') throw new ApiError(400, 'Only head-to-head games are ranked');
    const players = (g.players ?? []).filter(Boolean);
    if (players.length !== 2) throw new ApiError(400, 'Ranked needs exactly two players');
    if (!players.includes(callerUid)) throw new ApiError(403, 'Not a player in this game');
    const finished = g.status === 'completed' && ((g.roundsSetting ?? 1) <= 1 || g.matchState?.isMatchOver);
    if (!finished) throw new ApiError(409, 'Match is not over');

    const [a, b] = players;
    const refs = players.map((id) => adminDb.collection(RATINGS).doc(id));
    const profileRefs = players.map((id) => adminDb.collection('profiles').doc(id));
    const snaps = await Promise.all([...refs, ...profileRefs].map((r) => tx.get(r)));
    const cur = snaps.slice(0, 2).map((s) => (s.exists ? (s.data() as RatingDoc) : null));
    const names = snaps.slice(2).map((s) => (s.data() as { username?: string } | undefined)?.username ?? null);
    const ra = cur[0]?.elo ?? START_RATING;
    const rb = cur[1]?.elo ?? START_RATING;

    const winner = g.matchState?.matchWinnerId ?? g.winnerId ?? null;
    const sa: 0 | 0.5 | 1 = !winner ? 0.5 : winner === a ? 1 : 0;
    const sb: 0 | 0.5 | 1 = (1 - sa) as 0 | 0.5 | 1;
    const da = eloDelta(ra, rb, sa, cur[0]?.games ?? 0);
    const db = eloDelta(rb, ra, sb, cur[1]?.games ?? 0);

    const write = (i: number, rating: number, delta: number, score: number) => {
      const prev = cur[i];
      const elo = Math.max(800, rating + delta);
      tx.set(refs[i], {
        elo,
        peak: Math.max(prev?.peak ?? START_RATING, elo),
        games: (prev?.games ?? 0) + 1,
        wins: (prev?.wins ?? 0) + (score === 1 ? 1 : 0),
        losses: (prev?.losses ?? 0) + (score === 0 ? 1 : 0),
        draws: (prev?.draws ?? 0) + (score === 0.5 ? 1 : 0),
        username: names[i],
        updatedAt: FieldValue.serverTimestamp(),
      });
      return elo;
    };
    const after = { [a]: write(0, ra, da, sa), [b]: write(1, rb, db, sb) };
    const result = { gameId, deltas: { [a]: da, [b]: db }, before: { [a]: ra, [b]: rb }, after, createdAt: FieldValue.serverTimestamp() };
    tx.set(resultRef, result);
    return result;
  });
}

export async function getLeaderboard(kind: 'elo' | 'xp', limit: number, uid?: string) {
  const n = Math.max(5, Math.min(100, limit));
  if (kind === 'elo') {
    const snap = await adminDb.collection(RATINGS).where('games', '>', 0).orderBy('games').limit(1000).get();
    const rows = snap.docs
      .map((d) => ({ uid: d.id, ...(d.data() as RatingDoc) }))
      .sort((x, y) => y.elo - x.elo);
    const top = rows.slice(0, n);
    const mineIdx = uid ? rows.findIndex((r) => r.uid === uid) : -1;
    return {
      rows: top.map((r, i) => ({ rank: i + 1, uid: r.uid, name: r.username ?? 'Player', value: r.elo, games: r.games, wins: r.wins, losses: r.losses, draws: r.draws, peak: r.peak })),
      me: mineIdx >= 0 ? { rank: mineIdx + 1, value: rows[mineIdx].elo, games: rows[mineIdx].games } : null,
    };
  }
  const snap = await adminDb.collection(REWARDS).orderBy('xp', 'desc').limit(n).get();
  const ids = snap.docs.map((d) => d.id);
  const profiles = await Promise.all(ids.map((id) => adminDb.collection('profiles').doc(id).get()));
  let me: { rank: number; value: number } | null = null;
  if (uid) {
    const mine = (await adminDb.collection(REWARDS).doc(uid).get()).data() as RewardsDoc | undefined;
    if (mine?.xp) {
      const ahead = await adminDb.collection(REWARDS).where('xp', '>', mine.xp).count().get();
      me = { rank: ahead.data().count + 1, value: mine.xp };
    }
  }
  return {
    rows: snap.docs.map((d, i) => {
      const r = d.data() as RewardsDoc;
      return {
        rank: i + 1,
        uid: d.id,
        name: (profiles[i].data() as { username?: string } | undefined)?.username ?? 'Player',
        value: r.xp ?? 0,
        level: levelForXp(r.xp ?? 0),
      };
    }),
    me,
  };
}
