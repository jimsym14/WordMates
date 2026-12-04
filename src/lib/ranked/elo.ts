/**
 * Chess-style Elo. Score is 1 (win), 0.5 (draw), 0 (loss).
 * K shrinks as a player settles: 40 while provisional (< 20 games), 24 after,
 * 16 at Editor-in-chief (2000+).
 */

export const START_RATING = 1200;
export const PROVISIONAL_GAMES = 20;

export const kFactor = (rating: number, games: number) => (games < PROVISIONAL_GAMES ? 40 : rating >= 2000 ? 16 : 24);

export const expectedScore = (ra: number, rb: number) => 1 / (1 + Math.pow(10, (rb - ra) / 400));

export function eloDelta(ra: number, rb: number, score: 0 | 0.5 | 1, games: number) {
  const raw = Math.round(kFactor(ra, games) * (score - expectedScore(ra, rb)));
  // A decisive match always moves the rating by at least 1 point.
  if (score === 1) return Math.max(1, raw);
  if (score === 0) return Math.min(-1, raw);
  return raw;
}

/** Named bands, like chess titles, for the leaderboard. */
export function ratingBand(elo: number) {
  if (elo >= 2000) return 'Editor-in-chief';
  if (elo >= 1800) return 'Senior editor';
  if (elo >= 1600) return 'Columnist';
  if (elo >= 1450) return 'Reporter';
  if (elo >= 1300) return 'Copy editor';
  return 'Cub reporter';
}
