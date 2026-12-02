/**
 * Chess-style Elo. Score is 1 (win), 0.5 (draw), 0 (loss).
 * K shrinks as a player settles: 40 while provisional (< 20 games), 20 after,
 * 10 above 2400, the same schedule FIDE uses.
 */

export const START_RATING = 1200;
export const PROVISIONAL_GAMES = 20;

export const kFactor = (rating: number, games: number) => (games < PROVISIONAL_GAMES ? 40 : rating >= 2400 ? 10 : 20);

export const expectedScore = (ra: number, rb: number) => 1 / (1 + Math.pow(10, (rb - ra) / 400));

export function eloDelta(ra: number, rb: number, score: 0 | 0.5 | 1, games: number) {
  return Math.round(kFactor(ra, games) * (score - expectedScore(ra, rb)));
}

/** Named bands, like chess titles, for the leaderboard. */
export function ratingBand(elo: number) {
  if (elo >= 2200) return 'Editor-in-chief';
  if (elo >= 1900) return 'Senior editor';
  if (elo >= 1700) return 'Columnist';
  if (elo >= 1500) return 'Reporter';
  if (elo >= 1300) return 'Copy editor';
  return 'Cub reporter';
}
