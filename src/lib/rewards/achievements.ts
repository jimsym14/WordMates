/**
 * Achievements: earned from counters the server keeps on your rewards doc.
 * Shared by client (names, progress) and server (awarding). Some unlock a title.
 */

export interface Counts {
  games: number; // classic games finished
  wins: number; // classic wins (co-op solves count)
  versusWins: number; // classic head-to-head wins
  coop: number; // co-op games, classic or word games
  daily: number; // daily words solved
  streak: number; // best daily streak seen
  speedBest: number; // most words in one Speed run
  words: number; // word games finished
  wordWins: number; // word games won against a friend or bot
  sharpWins: number; // word games won against the sharp bot
  longest: number; // longest word found in Rack, Trail or Splice
  mindReader: number; // fewest questions to solve a Twenty-One (0 = never)
  openSolved: number; // Twenty-One "anything" rounds solved
}

export const EMPTY_COUNTS: Counts = {
  games: 0,
  wins: 0,
  versusWins: 0,
  coop: 0,
  daily: 0,
  streak: 0,
  speedBest: 0,
  words: 0,
  wordWins: 0,
  sharpWins: 0,
  longest: 0,
  mindReader: 0,
  openSolved: 0,
};

/** Counters that keep the best value rather than adding up. */
export const MAX_COUNTS: (keyof Counts)[] = ['streak', 'speedBest', 'longest'];
/** Lower is better, 0 means none yet. */
export const MIN_COUNTS: (keyof Counts)[] = ['mindReader'];

export interface Achievement {
  id: string;
  name: string;
  body: string;
  /** Progress towards it, 0..1, for the profile and market. */
  progress: (c: Counts) => number;
  /** Title key unlocked with it, if any. */
  title?: string;
  /** One-time coin bounty awarded when earned. */
  coins?: number;
}

const upTo = (v: number, n: number) => Math.min(1, v / n);

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-ink',
    name: 'First edition',
    body: 'Finish your first game of any kind.',
    progress: (c) => upTo(c.games + c.words + c.daily + (c.speedBest > 0 ? 1 : 0), 1),
    coins: 25,
  },
  { id: 'regular', name: 'Regular', body: 'Solve 10 daily words.', progress: (c) => upTo(c.daily, 10), title: 'regular', coins: 50 },
  { id: 'early-bird', name: 'Early bird', body: 'Reach a 7-day daily streak.', progress: (c) => upTo(c.streak, 7), title: 'early-bird', coins: 60 },
  { id: 'month', name: 'Every morning', body: 'Reach a 30-day daily streak.', progress: (c) => upTo(c.streak, 30), title: 'subscriber', coins: 150 },
  { id: 'rival', name: 'Rival', body: 'Win 10 head-to-head classic games.', progress: (c) => upTo(c.versusWins, 10), title: 'rival', coins: 60 },
  { id: 'team', name: 'Team player', body: 'Play 10 co-op games.', progress: (c) => upTo(c.coop, 10), title: 'team-player', coins: 50 },
  {
    id: 'wordsmith',
    name: 'Wordsmith',
    body: 'Find a seven-letter word in Trail or Splice.',
    progress: (c) => upTo(c.longest, 7),
    title: 'wordsmith',
    coins: 40,
  },
  { id: 'all-rounder', name: 'All-rounder', body: 'Finish 25 word games.', progress: (c) => upTo(c.words, 25), coins: 75 },
  { id: 'bot-breaker', name: 'Bot breaker', body: 'Beat the sharp bot.', progress: (c) => upTo(c.sharpWins, 1), title: 'bot-breaker', coins: 50 },
  {
    id: 'mind-reader',
    name: 'Mind reader',
    body: 'Solve a Twenty-One in 8 questions or fewer.',
    progress: (c) => (c.mindReader && c.mindReader <= 8 ? 1 : 0),
    title: 'mind-reader',
    coins: 50,
  },
  { id: 'twenty', name: 'Good questions', body: 'Find 5 things in Twenty-One’s anything rounds.', progress: (c) => upTo(c.openSolved, 5), coins: 60 },
  { id: 'quick', name: 'Quick draw', body: 'Solve 10 words in one Speed run.', progress: (c) => upTo(c.speedBest, 10), title: 'quick-draw', coins: 60 },
];

export const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export const earnedFrom = (c: Counts) => ACHIEVEMENTS.filter((a) => a.progress(c) >= 1).map((a) => a.id);

/** Apply a change: sums add, best-of keep the best. */
export function applyCounts(cur: Partial<Counts> | undefined, delta: Partial<Counts>): Counts {
  const out = { ...EMPTY_COUNTS, ...(cur ?? {}) };
  for (const [k, v] of Object.entries(delta) as [keyof Counts, number][]) {
    if (!v) continue;
    if (MAX_COUNTS.includes(k)) out[k] = Math.max(out[k], v);
    else if (MIN_COUNTS.includes(k)) out[k] = out[k] ? Math.min(out[k], v) : v;
    else out[k] += v;
  }
  return out;
}
