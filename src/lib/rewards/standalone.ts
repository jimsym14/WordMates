/**
 * Pure standalone reward math for Atlas Spin (`atlas`), Rootline (`etymology`),
 * and Foreign Press (`language`) Daily & Endless completions.
 * Shared by server (`claimStandalone`) and tests (`scripts/verify-games.ts`).
 */

export const STANDALONE_REWARD_GAMES = ['atlas', 'etymology', 'language', 'wordsearch', 'phrasebook'] as const;
export type StandaloneRewardGame = (typeof STANDALONE_REWARD_GAMES)[number];
export type StandaloneRewardMode = 'daily' | 'endless';

export const STANDALONE_ENDLESS_DAILY_CAP = 12;

export interface StandaloneRewardInput {
  game: StandaloneRewardGame;
  mode: StandaloneRewardMode;
  runId: string;
  score: number;
  rounds: number;
  solved: number;
}

export interface StandaloneRewardCalc {
  xp: number;
  coins: number;
  clampedScore: number;
  clampedRounds: number;
  clampedSolved: number;
  claimKeySuffix: string;
  throttled: boolean;
}

export function isStandaloneRewardGame(v: unknown): v is StandaloneRewardGame {
  return v === 'atlas' || v === 'etymology' || v === 'language' || v === 'wordsearch' || v === 'phrasebook';
}

export function computeStandaloneReward(
  input: StandaloneRewardInput,
  endlessClaimsToday = 0
): StandaloneRewardCalc {
  const clampedRounds = Math.max(1, Math.min(30, Math.floor(Number.isFinite(input.rounds) ? input.rounds : 1)));
  const clampedSolved = Math.max(0, Math.min(clampedRounds, Math.floor(Number.isFinite(input.solved) ? input.solved : 0)));
  const maxPerRound =
    input.game === 'atlas'
      ? 1150
      : input.game === 'etymology'
        ? 375
        : input.game === 'phrasebook'
          ? 420
          : input.game === 'wordsearch'
            ? 2400
            : 300;
  const clampedScore = Math.max(
    0,
    Math.min(clampedRounds * maxPerRound, Math.floor(Number.isFinite(input.score) ? input.score : 0))
  );
  const claimKeySuffix = `${input.game}_${input.mode}_${input.runId}`;

  const effort =
    input.game === 'atlas' || input.game === 'wordsearch'
      ? Math.min(60, Math.round(clampedScore / 80))
      : input.game === 'phrasebook'
        ? Math.min(60, Math.round(clampedScore / 30))
        : Math.min(60, Math.round(clampedScore / 25));

  if (input.mode === 'daily') {
    return {
      xp: Math.min(90, 20 + effort),
      coins: Math.min(28, 7 + Math.floor(effort / 3)),
      clampedScore,
      clampedRounds,
      clampedSolved,
      claimKeySuffix,
      throttled: false,
    };
  }

  if (clampedScore === 0 && clampedSolved === 0) {
    return {
      xp: 0,
      coins: 0,
      clampedScore,
      clampedRounds,
      clampedSolved,
      claimKeySuffix,
      throttled: false,
    };
  }

  const ratio = Math.min(1, clampedRounds / 5);
  const baseXp = Math.round(14 * ratio);
  const baseCoins = Math.round(5 * ratio);
  const rawXp = Math.min(85, baseXp + effort);
  const rawCoins = Math.min(25, baseCoins + Math.floor(effort / 3));
  const throttled = endlessClaimsToday >= STANDALONE_ENDLESS_DAILY_CAP;
  const factor = throttled ? 0.1 : 1;

  return {
    xp: Math.round(rawXp * factor),
    coins: Math.round(rawCoins * factor),
    clampedScore,
    clampedRounds,
    clampedSolved,
    claimKeySuffix,
    throttled,
  };
}
