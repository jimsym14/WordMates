/**
 * Server side of the word games. Every word and question goes through here, so
 * scores can't be made up on the client: words are checked against the board and
 * the dictionary, timed games stop accepting words when the clock runs out, and the
 * Twenty-One secret never leaves the server until the game is over.
 */
import { createHash, randomInt } from 'node:crypto';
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
  type CrosswordVariant,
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
import { botCrosswordRun, crosswordScore, crosswordScoreBreakdown, makeCrosswordBoard, type CrosswordScoreBreakdown } from './crossword';
import {
  cleanImposterConfig,
  clueLeaksSecret,
  IMPOSTER_CHAT_MAX,
  IMPOSTER_CLUE_MAX,
  IMPOSTER_DECK,
  IMPOSTER_MIN_PLAYERS,
  matchesSecretWord,
  newImposterServerState,
  tallyImposterVotes,
  type ImposterClientState,
  type ImposterConfig,
  type ImposterRoundOutcome,
  type ImposterServerState,
} from './imposter';
import {
  balanceTeamForPlayer,
  cardById,
  cleanTabooConfig,
  detectTabooViolation,
  drawTabooCard,
  matchesTabooAnswer,
  newTabooServerState,
  TABOO_CLUE_MAX,
  TABOO_GUESS_MAX,
  TABOO_MIN_COOP,
  TABOO_MIN_TEAMS,
  type TabooClientState,
  type TabooConfig,
  type TabooServerState,
  type TabooStreamEntry,
  type TabooTeamId,
} from './taboo';
import {
  botFlagRun,
  buildFlagDeck,
  cleanFlagSetup,
  flagRoundPoints,
  matchesCountryName,
  type FlagAnswerLog,
  type FlagSetup,
} from './geo';
import {
  botOutlineRun,
  buildOutlineDeck,
  cleanOutlineSetup,
  evaluateOutlineGuess,
  OUTLINE_MAX_TRIES,
  outlineRoundPoints,
  type OutlineRoundLog,
  type OutlineSetup,
} from './outline';
import {
  botAtlasRun,
  buildAtlasDeck,
  cleanAtlasSetup,
  evaluateAtlasCapital,
  evaluateAtlasSpot,
  type AtlasRoundLog,
  type AtlasSetup,
} from './atlas';
import {
  botEtymologyRun,
  buildEtymologyDeck,
  cleanEtymologySetup,
  evaluateEtymologyAnswer,
  type EtymologyAnswerLog,
  type EtymologySetup,
} from './etymology';
import {
  botLanguageRun,
  buildLanguageDeck,
  cleanLanguageSetup,
  isLanguageSkip,
  LANGUAGE_BY_CODE,
  languageRoundPoints,
  matchesLanguageName,
  type LanguageAnswerLog,
  type LanguagePresentation,
  type LanguageSetup,
} from './language';
import {
  botPhrasebookRun,
  buildPhrasebookDeck,
  cleanPhrasebookSetup,
  evaluatePhrasebookAnswer,
  type PhrasebookAnswerLog,
  type PhrasebookSetup,
} from './phrasebook';
import {
  botWordSearchRun,
  cleanWordSearchSetup,
  generateWordSearch,
  wordSearchScore,
  type WordSearchSetup,
} from './word-search';
import {
  botQuizRun,
  buildQuizDeck,
  cleanQuizSetup,
  fiftyFiftyEliminations,
  newQuizPartyState,
  QUIZ_MIN_PARTY,
  quizQuestionById,
  quizQuestionPoints,
  quizSeedHash,
  type QuizAnswerLog,
  type QuizClientState,
  type QuizPartyAnswer,
  type QuizPartyClientState,
  type QuizPartyPlayerState,
  type QuizPartyState,
  type QuizRunRecord,
  type QuizSetup,
} from './quiz';
import {
  applyAlphabetProgress,
  BOMB_BOT_UID,
  BOMB_MIN_PARTY,
  bombFuseMs,
  cleanBombConfig,
  defaultBombPlayer,
  newBombServerState,
  nextAliveUid,
  pickBombSyllable,
  pickBotBombWord,
  scoreBombWord,
  validateBombWord,
  type BombClientState,
  type BombConfig,
  type BombFeedEntry,
  type BombServerState,
} from './bomb';
import {
  botConnectionsRun,
  CONNECTIONS_MAX_MISTAKES,
  connectionsPuzzleById,
  connectionsPuzzleForSeed,
  connectionsScore,
  evaluateConnectionsGuess,
  pickConnectionsHint,
  shuffledTilesForPuzzle,
  type ConnectionsClientState,
  type ConnectionsRunRecord,
} from './connections';
import {
  cleanWavelengthConfig,
  drawWavelengthCard,
  WAVELENGTH_MIN_PLAYERS,
  WAVELENGTH_CLUE_MAX,
  wavelengthCardById,
  wavelengthPsychicScore,
  wavelengthTargetScore,
  newWavelengthServerState,
  type WavelengthClientState,
  type WavelengthConfig,
  type WavelengthRoundResult,
  type WavelengthServerState,
} from './wavelength';
import {
  cleanSpyConfig,
  dealSpyBoard,
  makeSpyLog,
  newSpyServerState,
  SPY_COOP_TURNS,
  SPY_MIN_PLAYERS_COOP,
  SPY_MIN_PLAYERS_TEAMS,
  validateSpyClue,
  type SpyClientState,
  type SpyConfig,
  type SpyFormat,
  type SpyServerState,
  type SpyTeam,
} from './spymaster';
import { cleanSpeedSetup, SPEED_TRIES, speedDeadline, speedSolved, speedTries, speedWord, type SpeedSetup } from './speed';
import { playGameName } from './modes';
import { fiveLetterWords, playDictionary } from './dictionary.server';
import { recordPair } from './pairs.server';

export const PLAYS = 'plays';
const GRACE_MS = 5000;
const ABSENCE_GRACE_MS = 2 * 60 * 1000;
const TEAM = 'team';

// Firestore update maps with dotted paths.
type Patch = Record<string, any>;

const today = () => new Date().toISOString().slice(0, 10);

export interface CrosswordChatMsg {
  id: string;
  uid: string;
  text: string;
  at: number;
  kind?: 'text' | 'quip';
}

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
  /** Optional list of friends invited directly from the lobby card. */
  invitedUids?: string[];
  /** Whether an open 1v1/coop lobby allows anyone with the link / public browse to join. */
  isPublic?: boolean;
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
  /** Crossword: Dictionary ('clues') or Codeword ('cipher'), solved entry IDs, reveal counts, and in-game chat. */
  crosswordVariant?: CrosswordVariant;
  cwSolved?: Record<string, string[]>;
  cwReveals?: Record<string, number>;
  cwChat?: CrosswordChatMsg[];
  /** Imposter party table state (server-authoritative, secrets stripped in readPlay). */
  imposter?: ImposterServerState | null;
  /** Redacted (Taboo) party/online state (server-authoritative, secret card stripped for guessers). */
  taboo?: TabooServerState | null;
  /** Flag Dash setup & per-player server-scored answer logs. */
  flags?: (FlagSetup & { answers: Record<string, FlagAnswerLog[]> }) | null;
  /** Borderline (Country Outline) setup & per-player round logs. */
  outline?: (OutlineSetup & { rounds: Record<string, OutlineRoundLog[]> }) | null;
  /** Atlas Spin (Borderless 2-color Globe) setup & per-player round logs. */
  atlas?: (AtlasSetup & { rounds: Record<string, AtlasRoundLog[]> }) | null;
  /** Rootline (Etymology) setup, per-player answer logs & unlocked hint indexes. */
  etymology?: (EtymologySetup & { answers: Record<string, EtymologyAnswerLog[]>; hints?: Record<string, number[]> }) | null;
  /** Foreign Press (Language ID) setup, per-player answer logs & hint counts per card. */
  language?: (LanguageSetup & { answers: Record<string, LanguageAnswerLog[]>; hints?: Record<string, Record<string, number>> }) | null;
  /** Phrasebook (Greek & Spanish learning) setup, answer logs & unlocked hint indexes. */
  phrasebook?: (PhrasebookSetup & { answers: Record<string, PhrasebookAnswerLog[]>; hints?: Record<string, number[]> }) | null;
  /** Word Search (Sopa de Letras) setup, found words per player, and hint counts. */
  wordsearch?: (WordSearchSetup & { found: Record<string, string[]>; hints: Record<string, number> }) | null;
  /** Pop Press (Quiz) solo/bot/1v1 state. */
  quiz?: {
    setup: QuizSetup;
    deck: string[];
    runs: Record<string, QuizRunRecord>;
    botRun?: QuizRunRecord | null;
  } | null;
  /** Pop Press (Quiz) party room state (2–8 players). */
  quizParty?: QuizPartyState | null;
  /** Hot Type (Word Bomb) elimination party or bot match state. */
  bomb?: BombServerState | null;
  /** Headlines (4×4 Connections) solo, bot, or 1v1 duel state. */
  connections?: {
    puzzleId: string;
    runs: Record<string, ConnectionsRunRecord>;
    botRun?: { score: number; solvedCount: number; mistakes: number; won: boolean } | null;
  } | null;
  /** Dial In (Wavelength Spectrum) online party state. */
  wavelength?: WavelengthServerState | null;
  /** Press Desk (5x5 Spymaster) online team/co-op party state. */
  spymaster?: SpyServerState | null;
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

function hashPasscode(raw: string): string {
  return createHash('sha256').update(raw.trim()).digest('hex');
}

async function createPlayInternal(
  user: RequestUser,
  input: {
    game: PlayGameId;
    style: PlayStyle;
    bot?: BotLevel;
    invitee?: string | null;
    wordForThem?: string | null;
    seed?: string;
    variant?: AsksVariant;
    crosswordVariant?: CrosswordVariant;
    imposterConfig?: Partial<ImposterConfig> | null;
    tabooConfig?: Partial<TabooConfig> | null;
    flags?: Partial<FlagSetup> | null;
    outline?: Partial<OutlineSetup> | null;
    atlas?: Partial<AtlasSetup> | null;
    etymology?: Partial<EtymologySetup> | null;
    language?: Partial<LanguageSetup> | null;
    phrasebook?: Partial<PhrasebookSetup> | null;
    wordsearch?: Partial<WordSearchSetup> | null;
    quiz?: Partial<QuizSetup> | null;
    bombConfig?: Partial<BombConfig> | null;
    connectionsPuzzleId?: string | null;
    wavelengthConfig?: Partial<WavelengthConfig> | null;
    spymasterConfig?: Partial<SpyConfig> | null;
    passcode?: string | null;
    speed?: Partial<SpeedSetup> | null;
  }
): Promise<{ id: string; doc: PlayDoc }> {
  const { game } = input;
  const open = game === 'asks' && input.variant === 'open';
  // An open round needs a person on the other side to answer.
  // Twenty-One has no co-op: one secret, one asker. Treat an old co-op request as versus.
  // Speed comes here only to race a friend; solo Speed stays on its own page.
  // Flag Dash and Borderline support solo, bot, and 1v1 pvp.
  // Pop Press supports solo, bot, 1v1 pvp, and 2–8 player party rooms.
  // Hot Type (Word Bomb) supports vs bot and 2–8 player party rooms.
  // Headlines (Connections) supports solo, bot, and 1v1 pvp.
  // Imposter, Redacted (Taboo), and Dial In (Wavelength) are party tables.
  const style: PlayStyle =
    game === 'imposter' || game === 'taboo' || game === 'wavelength' || game === 'spymaster'
      ? 'party'
      : game === 'bomb'
        ? input.style === 'bot'
          ? 'bot'
          : 'party'
        : game === 'quiz'
          ? input.style === 'party'
            ? 'party'
            : input.style === 'coop'
              ? 'pvp'
              : input.style
          : (game === 'flags' || game === 'outline' || game === 'atlas' || game === 'etymology' || game === 'language' || game === 'phrasebook' || game === 'connections') && input.style === 'coop'
            ? 'pvp'
            : (game === 'atlas' || game === 'etymology' || game === 'language' || game === 'phrasebook' || game === 'connections') && input.style === 'party'
              ? 'solo'
              : open || game === 'speed' || (game === 'asks' && input.style === 'coop')
                ? 'pvp'
                : input.style === 'party'
                  ? 'solo'
                  : input.style;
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
    invitedUids: (style === 'pvp' || style === 'coop') && input.invitee ? [input.invitee] : [],
    isPublic: false,
    status: style === 'solo' || style === 'bot' ? 'live' : 'open',
    day: today(),
    createdAt: now,
    startedAt: (game === 'crossword' || game === 'flags' || game === 'outline' || game === 'atlas' || game === 'etymology' || game === 'language' || game === 'phrasebook' || game === 'wordsearch' || game === 'quiz' || game === 'connections') && style !== 'pvp' && style !== 'coop' && style !== 'party' ? { [user.uid]: Date.now() } : {},
    finishedAt: {},
    words: {},
    result: null,
    rematchId: null,
  };

  if (game === 'speed') {
    doc.speed = { ...cleanSpeedSetup(input.speed), log: {} };
  } else if (game === 'flags') {
    doc.flags = { ...cleanFlagSetup(input.flags), answers: {} };
  } else if (game === 'outline') {
    doc.outline = { ...cleanOutlineSetup(input.outline), rounds: {} };
  } else if (game === 'atlas') {
    doc.atlas = { ...cleanAtlasSetup(input.atlas), rounds: {} };
  } else if (game === 'etymology') {
    doc.etymology = { ...cleanEtymologySetup(input.etymology), answers: {}, hints: {} };
  } else if (game === 'language') {
    doc.language = { ...cleanLanguageSetup(input.language), answers: {}, hints: {} };
  } else if (game === 'phrasebook') {
    doc.phrasebook = { ...cleanPhrasebookSetup(input.phrasebook), answers: {}, hints: {} };
  } else if (game === 'wordsearch') {
    doc.wordsearch = { ...cleanWordSearchSetup(input.wordsearch), found: {}, hints: {} };
  } else if (game === 'quiz') {
    const clean = cleanQuizSetup(input.quiz);
    const { passcode: cleanPass, ...persisted } = clean;
    if (style === 'party') {
      const rawCode = typeof input.passcode === 'string' && input.passcode.trim().length > 0 ? input.passcode.trim() : (cleanPass ?? '');
      const passcodeHash = persisted.isPublic === false && rawCode ? hashPasscode(rawCode) : null;
      if (persisted.isPublic === false && !passcodeHash) {
        persisted.isPublic = true;
      }
      doc.quizParty = newQuizPartyState(user.uid, persisted, passcodeHash);
    } else {
      const deck = buildQuizDeck(quizSeedHash(seed), persisted);
      doc.quiz = { setup: persisted, deck, runs: {} };
    }
  } else if (game === 'bomb') {
    const cfg = cleanBombConfig(input.bombConfig);
    const rawCode = typeof input.passcode === 'string' ? input.passcode.trim() : '';
    const passcodeHash = style === 'party' && cfg.visibility === 'private' && rawCode ? hashPasscode(rawCode) : null;
    if (cfg.visibility === 'private' && !passcodeHash) cfg.visibility = 'public';
    const b = newBombServerState(user.uid, cfg, passcodeHash);
    if (style === 'bot') {
      const lvl = input.bot ?? 'steady';
      const label = lvl === 'easy' ? 'Easy bot' : lvl === 'sharp' ? 'Sharp bot' : 'Steady bot';
      doc.names[BOMB_BOT_UID] = label;
      b.players[BOMB_BOT_UID] = defaultBombPlayer(cfg.startingHearts);
      b.turnOrder = [user.uid, BOMB_BOT_UID];
      b.activeUid = user.uid;
      b.phase = 'live';
      const picked = pickBombSyllable(0, '', (m) => randomInt(m));
      b.syllable = picked.syllable;
      b.tier = picked.tier;
      b.fuseMs = bombFuseMs(cfg.pace, 0, 2);
      const tNow = Date.now();
      b.startedAt = tNow;
      b.turnEndsAt = tNow + b.fuseMs;
      b.feed = [makeBombFeed('system', 'system', `Vs ${label} — type a word with “${picked.syllable}”!`, picked.syllable)];
    }
    doc.bomb = b;
  } else if (game === 'connections') {
    const puzzle = connectionsPuzzleForSeed(seed, input.connectionsPuzzleId);
    doc.connections = { puzzleId: puzzle.id, runs: {} };
  } else if (game === 'wavelength') {
    const cfg = cleanWavelengthConfig(input.wavelengthConfig);
    const rawCode = typeof input.passcode === 'string' ? input.passcode.trim() : '';
    const passcodeHash = cfg.visibility === 'private' && rawCode ? hashPasscode(rawCode) : null;
    if (cfg.visibility === 'private' && !passcodeHash) cfg.visibility = 'public';
    doc.wavelength = newWavelengthServerState(user.uid, cfg, passcodeHash);
  } else if (game === 'spymaster') {
    const cfg = cleanSpyConfig(input.spymasterConfig);
    const rawCode = typeof input.passcode === 'string' ? input.passcode.trim() : '';
    const passcodeHash = cfg.visibility === 'private' && rawCode ? hashPasscode(rawCode) : null;
    if (cfg.visibility === 'private' && !passcodeHash) cfg.visibility = 'public';
    doc.spymaster = newSpyServerState(user.uid, cfg, passcodeHash);
  } else if (game === 'crossword') {
    doc.crosswordVariant = input.crosswordVariant === 'cipher' ? 'cipher' : 'clues';
    doc.cwSolved = {};
    doc.cwReveals = {};
    doc.cwChat = [];
  } else if (game === 'imposter') {
    const cfg = cleanImposterConfig(input.imposterConfig);
    const rawCode = typeof input.passcode === 'string' ? input.passcode.trim() : '';
    const passcodeHash = cfg.visibility === 'private' && rawCode ? hashPasscode(rawCode) : null;
    if (cfg.visibility === 'private' && !passcodeHash) {
      cfg.visibility = 'public';
    }
    doc.imposter = newImposterServerState(cfg, passcodeHash);
    doc.imposter.scores[user.uid] = 0;
  } else if (game === 'taboo') {
    const cfg = cleanTabooConfig(input.tabooConfig);
    const rawCode = typeof input.passcode === 'string' ? input.passcode.trim() : '';
    const passcodeHash = cfg.visibility === 'private' && rawCode ? hashPasscode(rawCode) : null;
    if (cfg.visibility === 'private' && !passcodeHash) {
      cfg.visibility = 'public';
    }
    doc.taboo = newTabooServerState(cfg, passcodeHash);
    doc.taboo.teams.cobalt = [user.uid];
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
  return { id: ref.id, doc };
}

export async function createPlay(user: RequestUser, input: Parameters<typeof createPlayInternal>[1]) {
  const { id } = await createPlayInternal(user, input);
  return id;
}

export async function createPlayWithView(user: RequestUser, input: Parameters<typeof createPlayInternal>[1]) {
  const { id, doc } = await createPlayInternal(user, input);
  return { id, view: projectPlayView(user.uid, id, doc) };
}

export async function joinPlay(user: RequestUser, id: string, wordForThem?: string | null, passcode?: string | null) {
  const ref = adminDb.collection(PLAYS).doc(id);
  const words5 = await fiveLetterWords();
  let joinedNotify: { to: string; game: PlayGameId } | null = null;
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    if (d.players.includes(user.uid)) return;

    if (d.game === 'imposter' && d.imposter) {
      if (d.imposter.phase !== 'lobby' && d.imposter.phase !== 'reveal') {
        throw new ApiError(409, 'Round is in progress — catch the next one', { code: 'in_progress' });
      }
      if (d.players.length >= d.imposter.config.maxPlayers) {
        throw new ApiError(409, 'This table is full', { code: 'full' });
      }
      if (d.imposter.passcodeHash) {
        const raw = String(passcode ?? '').trim();
        const ok = raw === d.imposter.passcodeHash || (raw.length > 0 && hashPasscode(raw) === d.imposter.passcodeHash);
        if (!ok) throw new ApiError(403, 'Wrong table passcode', { code: 'bad_passcode' });
      }
      const patch: Patch = {
        players: [...d.players, user.uid],
        activePlayers: Array.from(new Set([...(d.activePlayers ?? []), user.uid])),
        absentClosesAt: null,
        [`names.${user.uid}`]: nameOf(user),
      };
      if (d.imposter.scores?.[user.uid] === undefined) {
        patch[`imposter.scores.${user.uid}`] = 0;
      }
      tx.update(ref, patch);
      return;
    }

    if (d.game === 'taboo' && d.taboo) {
      if (d.taboo.phase === 'live') {
        throw new ApiError(409, 'Turn is live — join when this turn wraps up', { code: 'in_progress' });
      }
      if (d.players.length >= d.taboo.config.maxPlayers) {
        throw new ApiError(409, 'This table is full', { code: 'full' });
      }
      if (d.taboo.passcodeHash) {
        const raw = String(passcode ?? '').trim();
        const ok = raw === d.taboo.passcodeHash || (raw.length > 0 && hashPasscode(raw) === d.taboo.passcodeHash);
        if (!ok) throw new ApiError(403, 'Wrong table passcode', { code: 'bad_passcode' });
      }
      const team = balanceTeamForPlayer(d.taboo.teams, d.taboo.config.format);
      const nextTeams = {
        cobalt: d.taboo.teams.cobalt.filter((p) => p !== user.uid),
        pink: d.taboo.teams.pink.filter((p) => p !== user.uid),
      };
      nextTeams[team] = [...nextTeams[team], user.uid];
      const nextOrder = {
        cobalt: d.taboo.teamOrder.cobalt.filter((p) => p !== user.uid),
        pink: d.taboo.teamOrder.pink.filter((p) => p !== user.uid),
      };
      if (d.taboo.phase !== 'lobby' && d.taboo.phase !== 'match_over') {
        nextOrder[team] = [...nextOrder[team], user.uid];
      }
      tx.update(ref, {
        players: [...d.players, user.uid],
        activePlayers: Array.from(new Set([...(d.activePlayers ?? []), user.uid])),
        absentClosesAt: null,
        [`names.${user.uid}`]: nameOf(user),
        'taboo.teams': nextTeams,
        'taboo.teamOrder': nextOrder,
      });
      return;
    }

    if (d.game === 'quiz' && d.quizParty) {
      if (d.quizParty.phase !== 'lobby' && d.quizParty.phase !== 'podium') {
        throw new ApiError(409, 'Quiz is live — join after this round wraps up', { code: 'in_progress' });
      }
      if (d.players.length >= d.quizParty.setup.maxPlayers) {
        throw new ApiError(409, 'This room is full', { code: 'full' });
      }
      if (d.quizParty.passcodeHash) {
        const raw = String(passcode ?? '').trim();
        const ok = raw === d.quizParty.passcodeHash || (raw.length > 0 && hashPasscode(raw) === d.quizParty.passcodeHash);
        if (!ok) throw new ApiError(403, 'Wrong room passcode', { code: 'bad_passcode' });
      }
      const patch: Patch = {
        players: [...d.players, user.uid],
        activePlayers: Array.from(new Set([...(d.activePlayers ?? []), user.uid])),
        absentClosesAt: null,
        [`names.${user.uid}`]: nameOf(user),
      };
      if (!d.quizParty.players[user.uid]) {
        patch[`quizParty.players.${user.uid}`] = {
          score: 0,
          streak: 0,
          bestStreak: 0,
          correctCount: 0,
          fiftyFiftyUsed: false,
          totalElapsedMs: 0,
        } satisfies QuizPartyPlayerState;
      }
      tx.update(ref, patch);
      return;
    }

    if (d.game === 'wavelength' && d.wavelength) {
      if (d.wavelength.phase !== 'lobby' && d.wavelength.phase !== 'podium') {
        throw new ApiError(409, 'Round is live — join when this round wraps up', { code: 'in_progress' });
      }
      if (d.players.length >= d.wavelength.config.maxPlayers) {
        throw new ApiError(409, 'This room is full', { code: 'full' });
      }
      if (d.wavelength.passcodeHash) {
        const raw = String(passcode ?? '').trim();
        const ok = raw === d.wavelength.passcodeHash || (raw.length > 0 && hashPasscode(raw) === d.wavelength.passcodeHash);
        if (!ok) throw new ApiError(403, 'Wrong room passcode', { code: 'bad_passcode' });
      }
      const patch: Patch = {
        players: [...d.players, user.uid],
        activePlayers: Array.from(new Set([...(d.activePlayers ?? []), user.uid])),
        absentClosesAt: null,
        [`names.${user.uid}`]: nameOf(user),
        'wavelength.psychicOrder': Array.from(new Set([...d.wavelength.psychicOrder, user.uid])),
      };
      if (d.wavelength.scores[user.uid] === undefined) {
        patch[`wavelength.scores.${user.uid}`] = 0;
      }
      tx.update(ref, patch);
      return;
    }

    if (d.game === 'spymaster' && d.spymaster) {
      const sp = d.spymaster;
      if (sp.phase !== 'lobby' && sp.phase !== 'over') {
        throw new ApiError(409, 'Board is live — join when this round wraps up', { code: 'in_progress' });
      }
      if (d.players.length >= sp.config.maxPlayers) {
        throw new ApiError(409, 'This room is full', { code: 'full' });
      }
      if (sp.passcodeHash) {
        const raw = String(passcode ?? '').trim();
        const ok = raw === sp.passcodeHash || (raw.length > 0 && hashPasscode(raw) === sp.passcodeHash);
        if (!ok) throw new ApiError(403, 'Wrong room passcode', { code: 'bad_passcode' });
      }
      const nextCobalt = [...sp.teams.cobalt.filter((u) => u !== user.uid)];
      const nextPink = [...sp.teams.pink.filter((u) => u !== user.uid)];
      const team: SpyTeam =
        sp.config.format === 'coop' ? 'cobalt' : nextCobalt.length <= nextPink.length ? 'cobalt' : 'pink';
      if (team === 'cobalt') nextCobalt.push(user.uid);
      else nextPink.push(user.uid);
      const nextChiefs = { ...sp.chiefs };
      if (!nextChiefs[team]) nextChiefs[team] = user.uid;
      tx.update(ref, {
        players: [...d.players, user.uid],
        activePlayers: Array.from(new Set([...(d.activePlayers ?? []), user.uid])),
        absentClosesAt: null,
        [`names.${user.uid}`]: nameOf(user),
        'spymaster.teams': { cobalt: nextCobalt, pink: nextPink },
        'spymaster.chiefs': nextChiefs,
      });
      return;
    }

    if (d.game === 'bomb' && d.bomb) {
      if (d.style !== 'party') throw new ApiError(403, 'This is a bot match');
      if (d.bomb.phase !== 'lobby' && d.bomb.phase !== 'over') {
        throw new ApiError(409, 'Round is live — join when this round finishes', { code: 'in_progress' });
      }
      if (d.players.length >= d.bomb.config.maxPlayers) {
        throw new ApiError(409, 'This room is full', { code: 'full' });
      }
      if (d.bomb.passcodeHash) {
        const raw = String(passcode ?? '').trim();
        const ok = raw === d.bomb.passcodeHash || (raw.length > 0 && hashPasscode(raw) === d.bomb.passcodeHash);
        if (!ok) throw new ApiError(403, 'Wrong room passcode', { code: 'bad_passcode' });
      }
      const patch: Patch = {
        players: [...d.players, user.uid],
        activePlayers: Array.from(new Set([...(d.activePlayers ?? []), user.uid])),
        absentClosesAt: null,
        [`names.${user.uid}`]: nameOf(user),
        'bomb.turnOrder': Array.from(new Set([...d.bomb.turnOrder, user.uid])),
      };
      if (!d.bomb.players[user.uid]) {
        patch[`bomb.players.${user.uid}`] = defaultBombPlayer(d.bomb.config.startingHearts);
      }
      tx.update(ref, patch);
      return;
    }

    if (d.status !== 'open' || d.players.length >= 2) throw new ApiError(409, 'This game is full', { code: 'full' });
    // A private link works until the host reserves the seat for specific friends.
    const reserved = new Set([...(d.invitedUids ?? []), ...(d.invitee ? [d.invitee] : [])]);
    if (!d.isPublic && reserved.size && !reserved.has(user.uid)) {
      throw new ApiError(403, 'This invite is for someone else', { code: 'not_invited' });
    }
    const patch: Patch = {
      players: [...d.players, user.uid],
      activePlayers: Array.from(new Set([...(d.activePlayers ?? []), user.uid])),
      absentClosesAt: null,
      [`names.${user.uid}`]: nameOf(user),
      status: 'live',
    };
    if (d.game === 'crossword' || d.game === 'flags' || d.game === 'outline' || d.game === 'atlas' || d.game === 'etymology' || d.game === 'language' || d.game === 'phrasebook' || d.game === 'wordsearch' || d.game === 'quiz' || d.game === 'connections') {
      // Leave startedAt unset so Player 2 gets the same Ready screen & 3-2-1 countdown as Player 1.
    } else if (d.variant === 'open' && d.duel) {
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
    if (d.createdBy !== user.uid) {
      joinedNotify = { to: d.createdBy, game: d.game };
    }
  });
  if (joinedNotify) {
    const { to, game } = joinedNotify as { to: string; game: PlayGameId };
    await enqueueNotification({
      userId: to,
      type: 'match-update',
      payload: {
        from: user.uid,
        fromDisplayName: nameOf(user),
        playId: id,
        game,
        title: 'Opponent joined!',
        summary: `${nameOf(user)} joined your ${playGameName(game)} lobby.`,
      },
    }).catch(() => undefined);
  }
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
    if (d.game === 'imposter' && d.imposter) {
      const imp = d.imposter;
      const nextActive = (d.activePlayers ?? []).filter((p) => p !== user.uid);
      const nextOrder = imp.turnOrder.filter((p) => p !== user.uid && remaining.includes(p));
      const patch: Patch = {
        players: remaining,
        activePlayers: nextActive,
        absentClosesAt: nextActive.length === 0 ? Date.now() + ABSENCE_GRACE_MS : null,
        'imposter.turnOrder': nextOrder,
      };
      if (d.createdBy === user.uid && remaining.length > 0) {
        patch.createdBy = remaining[0];
      }

      const activeRound = imp.phase === 'briefing' || imp.phase === 'clues' || imp.phase === 'vote' || imp.phase === 'last_guess';
      if (activeRound) {
        const remainingImposters = imp.imposterIds.filter((p) => p !== user.uid && remaining.includes(p));
        // Imposter left (or the caught imposter left during last_guess): award crew forfeit win.
        if (remainingImposters.length === 0 || (imp.phase === 'last_guess' && imp.caughtImposterId === user.uid)) {
          const pointsAwarded: Record<string, number> = {};
          const nextScores: Record<string, number> = { ...imp.scores };
          for (const p of remaining) {
            const pts = imp.imposterIds.includes(p) ? 0 : 125;
            pointsAwarded[p] = pts;
            nextScores[p] = (nextScores[p] ?? 0) + pts;
          }
          patch['imposter.phase'] = 'reveal';
          patch['imposter.caughtImposterId'] = null;
          patch['imposter.scores'] = nextScores;
          patch['imposter.outcome'] = {
            winner: 'crew',
            reason: 'forfeit',
            votedOutId: user.uid,
            tally: tallyImposterVotes(imp.votes).tally,
            lastGuess: null,
            pointsAwarded,
          } satisfies ImposterRoundOutcome;
        } else if (remaining.length < IMPOSTER_MIN_PLAYERS) {
          // Too few players left to keep playing meaningfully: reset cleanly to lobby.
          const msg = {
            id: `${Date.now().toString(36)}-${randomInt(1000, 9999)}`,
            uid: 'system',
            text: `${d.names[user.uid] ?? 'A player'} left — not enough players, back to the table.`,
            at: Date.now(),
          };
          patch['imposter.phase'] = 'lobby';
          patch['imposter.readyIds'] = [];
          patch['imposter.clues'] = [];
          patch['imposter.votes'] = {};
          patch['imposter.caughtImposterId'] = null;
          patch['imposter.outcome'] = null;
          patch['imposter.turnIndex'] = 0;
          patch['imposter.chat'] = [...(imp.chat ?? []), msg].slice(-60);
        } else if (imp.phase === 'briefing') {
          const nextReady = imp.readyIds.filter((p) => p !== user.uid);
          patch['imposter.readyIds'] = nextReady;
          if (remaining.every((p) => nextReady.includes(p))) {
            patch['imposter.phase'] = 'clues';
          }
        } else if (imp.phase === 'clues') {
          // Subtract departed player's completed turns from turnIndex so active speaker pointer stays exact.
          const oldOrder = imp.turnOrder.filter((p) => d.players.includes(p));
          let priorTurns = 0;
          if (oldOrder.length > 0) {
            for (let i = 0; i < imp.turnIndex; i++) {
              if (oldOrder[i % oldOrder.length] === user.uid) priorTurns++;
            }
          }
          const nextIdx = Math.max(0, imp.turnIndex - priorTurns);
          patch['imposter.turnIndex'] = nextIdx;
          if (nextOrder.length === 0 || nextIdx >= nextOrder.length * imp.config.clueRounds) {
            patch['imposter.phase'] = 'vote';
          }
        } else if (imp.phase === 'vote') {
          // Strip departed player's vote and any votes targeting them; auto-tally if everyone remaining voted.
          const nextVotes: Record<string, string> = {};
          for (const [voter, target] of Object.entries(imp.votes ?? {})) {
            if (voter === user.uid || target === user.uid) continue;
            if (remaining.includes(voter)) nextVotes[voter] = target;
          }
          if (remaining.every((p) => Boolean(nextVotes[p]))) {
            Object.assign(patch, resolveImposterTally({ ...d, players: remaining }, imp, nextVotes));
          } else {
            patch['imposter.votes'] = nextVotes;
          }
        }
      }
      tx.update(ref, patch);
      return;
    }
    if (d.game === 'taboo' && d.taboo) {
      const tb = d.taboo;
      const nextActive = (d.activePlayers ?? []).filter((p) => p !== user.uid);
      const nextTeams = {
        cobalt: tb.teams.cobalt.filter((p) => p !== user.uid),
        pink: tb.teams.pink.filter((p) => p !== user.uid),
      };
      const nextOrder = {
        cobalt: tb.teamOrder.cobalt.filter((p) => p !== user.uid),
        pink: tb.teamOrder.pink.filter((p) => p !== user.uid),
      };
      const patch: Patch = {
        players: remaining,
        activePlayers: nextActive,
        absentClosesAt: nextActive.length === 0 ? Date.now() + ABSENCE_GRACE_MS : null,
        'taboo.teams': nextTeams,
        'taboo.teamOrder': nextOrder,
      };
      if (d.createdBy === user.uid && remaining.length > 0) {
        patch.createdBy = remaining[0];
      }
      const inGame = tb.phase === 'handoff' || tb.phase === 'live' || tb.phase === 'turn_summary';
      const tooFew =
        tb.config.format === 'coop'
          ? remaining.length < TABOO_MIN_COOP
          : nextTeams.cobalt.length < 2 || nextTeams.pink.length < 2;
      if (inGame && tooFew) {
        const msg: TabooStreamEntry = {
          id: `${Date.now().toString(36)}-${randomInt(1000, 9999)}`,
          uid: 'system',
          kind: 'system',
          text: `${d.names[user.uid] ?? 'A player'} left — back to the lobby to rebalance teams.`,
          at: Date.now(),
        };
        patch['taboo.phase'] = 'lobby';
        patch['taboo.currentCardId'] = null;
        patch['taboo.turnEndsAt'] = null;
        patch['taboo.activeGiverUid'] = null;
        patch['taboo.overtime'] = false;
        patch['taboo.stream'] = [...(tb.stream ?? []), msg].slice(-80);
      } else if (tb.phase === 'live' && tb.activeGiverUid === user.uid) {
        const msg: TabooStreamEntry = {
          id: `${Date.now().toString(36)}-${randomInt(1000, 9999)}`,
          uid: 'system',
          kind: 'system',
          text: `${d.names[user.uid] ?? 'Clue-giver'} left — turn wrapped up.`,
          at: Date.now(),
        };
        patch['taboo.phase'] = 'turn_summary';
        patch['taboo.turnEndsAt'] = null;
        patch['taboo.currentCardId'] = null;
        patch['taboo.stream'] = [...(tb.stream ?? []), msg].slice(-80);
      } else if (tb.phase === 'handoff' && tb.activeGiverUid === user.uid) {
        const activeList = nextOrder[tb.activeTeam].length ? nextOrder[tb.activeTeam] : nextTeams[tb.activeTeam];
        patch['taboo.activeGiverUid'] = activeList[0] ?? null;
      }
      tx.update(ref, patch);
      return;
    }
    if (d.game === 'quiz' && d.quizParty) {
      const qp = d.quizParty;
      const nextActive = (d.activePlayers ?? []).filter((p) => p !== user.uid);
      const patch: Patch = {
        players: remaining,
        activePlayers: nextActive,
        absentClosesAt: nextActive.length === 0 ? Date.now() + ABSENCE_GRACE_MS : null,
      };
      if (d.createdBy === user.uid && remaining.length > 0) {
        patch.createdBy = remaining[0];
      }
      if (qp.phase === 'lobby') {
        const nextPlayers = { ...qp.players };
        delete nextPlayers[user.uid];
        patch['quizParty.players'] = nextPlayers;
      } else if ((qp.phase === 'question' || qp.phase === 'reveal') && remaining.length < QUIZ_MIN_PARTY) {
        const resetPlayers: Record<string, QuizPartyPlayerState> = {};
        for (const p of remaining) {
          resetPlayers[p] = { score: 0, streak: 0, bestStreak: 0, correctCount: 0, fiftyFiftyUsed: false, totalElapsedMs: 0 };
        }
        patch['quizParty.phase'] = 'lobby';
        patch['quizParty.deck'] = [];
        patch['quizParty.answers'] = {};
        patch['quizParty.questionIndex'] = 0;
        patch['quizParty.questionEndsAt'] = 0;
        patch['quizParty.revealEndsAt'] = 0;
        patch['quizParty.players'] = resetPlayers;
      } else if (qp.phase === 'question' && remaining.every((p) => Boolean(qp.answers[p]))) {
        patch['quizParty.phase'] = 'reveal';
        patch['quizParty.revealEndsAt'] = Date.now() + 4500;
      }
      tx.update(ref, patch);
      return;
    }
    if (d.game === 'wavelength' && d.wavelength) {
      const wl = d.wavelength;
      const nextActive = (d.activePlayers ?? []).filter((p) => p !== user.uid);
      const nextOrder = wl.psychicOrder.filter((p) => p !== user.uid && remaining.includes(p));
      const patch: Patch = {
        players: remaining,
        activePlayers: nextActive,
        absentClosesAt: nextActive.length === 0 ? Date.now() + ABSENCE_GRACE_MS : null,
        'wavelength.psychicOrder': nextOrder,
      };
      if (d.createdBy === user.uid && remaining.length > 0) patch.createdBy = remaining[0];
      if ((wl.phase === 'clue' || wl.phase === 'dial' || wl.phase === 'reveal') && remaining.length < WAVELENGTH_MIN_PLAYERS) {
        patch['wavelength.phase'] = 'lobby';
        patch['wavelength.psychicUid'] = null;
        patch['wavelength.currentCardId'] = null;
        patch['wavelength.clue'] = '';
        patch['wavelength.guesses'] = {};
        patch['wavelength.redrewThisTurn'] = false;
      } else if ((wl.phase === 'clue' || wl.phase === 'dial') && wl.psychicUid === user.uid) {
        const order = nextOrder.length ? nextOrder : remaining;
        const nextPsychic = order[wl.psychicIndex % order.length] ?? null;
        const drawn = drawWavelengthCard(wl.config.category, wl.usedCardIds, (m) => randomInt(m));
        patch['wavelength.phase'] = 'clue';
        patch['wavelength.psychicUid'] = nextPsychic;
        patch['wavelength.currentCardId'] = drawn.card.id;
        patch['wavelength.usedCardIds'] = drawn.usedCardIds.slice(-120);
        patch['wavelength.target'] = randomInt(10, 91);
        patch['wavelength.clue'] = '';
        patch['wavelength.guesses'] = {};
        patch['wavelength.redrewThisTurn'] = false;
      } else if (wl.phase === 'dial') {
        const nextGuesses = { ...wl.guesses };
        delete nextGuesses[user.uid];
        const guessers = remaining.filter((u) => u !== wl.psychicUid);
        if (guessers.length > 0 && guessers.every((u) => nextGuesses[u] !== undefined)) {
          Object.assign(patch, resolveWavelengthReveal({ ...d, players: remaining }, wl, nextGuesses));
        } else {
          patch['wavelength.guesses'] = nextGuesses;
        }
      }
      tx.update(ref, patch);
      return;
    }
    if (d.game === 'spymaster' && d.spymaster) {
      const sp = d.spymaster;
      const nextActive = (d.activePlayers ?? []).filter((p) => p !== user.uid);
      const nextCobalt = sp.teams.cobalt.filter((p) => p !== user.uid && remaining.includes(p));
      const nextPink = sp.teams.pink.filter((p) => p !== user.uid && remaining.includes(p));
      const nextChiefs = {
        cobalt: sp.chiefs.cobalt === user.uid ? null : sp.chiefs.cobalt,
        pink: sp.chiefs.pink === user.uid ? null : sp.chiefs.pink,
      };
      const nextMarks: Record<string, number[]> = { ...(sp.marks ?? {}) };
      delete nextMarks[user.uid];
      const patch: Patch = {
        players: remaining,
        activePlayers: nextActive,
        absentClosesAt: nextActive.length === 0 ? Date.now() + ABSENCE_GRACE_MS : null,
        'spymaster.teams': { cobalt: nextCobalt, pink: nextPink },
        'spymaster.marks': nextMarks,
      };
      if (d.createdBy === user.uid && remaining.length > 0) patch.createdBy = remaining[0];
      const isLive = sp.phase === 'clue' || sp.phase === 'guess';
      if (isLive && sp.config.format === 'coop' && remaining.length < SPY_MIN_PLAYERS_COOP) {
        patch['spymaster.phase'] = 'lobby';
        patch['spymaster.currentClue'] = null;
        patch['spymaster.marks'] = {};
        patch['spymaster.log'] = [...(sp.log ?? []), makeSpyLog('cobalt', 'system', 'Returned to lobby — need 2+ players.')].slice(-30);
      } else if (isLive && sp.config.format === 'teams' && (nextCobalt.length < 2 || nextPink.length < 2)) {
        patch['spymaster.phase'] = 'lobby';
        patch['spymaster.currentClue'] = null;
        patch['spymaster.marks'] = {};
        patch['spymaster.log'] = [...(sp.log ?? []), makeSpyLog('cobalt', 'system', 'Returned to lobby — each desk needs 2+ players.')].slice(-30);
      } else if (isLive) {
        if (!nextChiefs.cobalt && nextCobalt.length > 0) nextChiefs.cobalt = nextCobalt[0];
        if (sp.config.format === 'teams' && !nextChiefs.pink && nextPink.length > 0) nextChiefs.pink = nextPink[0];
      }
      patch['spymaster.chiefs'] = nextChiefs;
      tx.update(ref, patch);
      return;
    }
    if (d.game === 'bomb' && d.bomb) {
      const b = d.bomb;
      const nextActive = (d.activePlayers ?? []).filter((p) => p !== user.uid);
      const nextOrder = b.turnOrder.filter((p) => p !== user.uid);
      const nextPlayers = { ...b.players };
      const patch: Patch = {
        players: remaining,
        activePlayers: nextActive,
        absentClosesAt: nextActive.length === 0 ? Date.now() + ABSENCE_GRACE_MS : null,
        'bomb.turnOrder': nextOrder,
      };
      if (d.createdBy === user.uid && remaining.length > 0) patch.createdBy = remaining[0];
      if (b.phase === 'lobby') {
        delete nextPlayers[user.uid];
        patch['bomb.players'] = nextPlayers;
      } else if (b.phase === 'live') {
        if (nextPlayers[user.uid]) {
          nextPlayers[user.uid] = { ...nextPlayers[user.uid], alive: false, hearts: 0 };
        }
        const aliveList = nextOrder.filter((u) => nextPlayers[u]?.alive);
        const msg = makeBombFeed('system', 'system', `${d.names[user.uid] ?? 'Player'} stepped out.`);
        if (aliveList.length <= 1) {
          patch['bomb.players'] = nextPlayers;
          patch['bomb.phase'] = 'over';
          patch['bomb.winnerUid'] = aliveList[0] ?? null;
          patch['bomb.activeUid'] = null;
          patch['bomb.turnEndsAt'] = 0;
          patch['bomb.finishedAt'] = Date.now();
          patch['bomb.feed'] = [...(b.feed ?? []), msg].slice(-40);
        } else {
          patch['bomb.players'] = nextPlayers;
          if (b.activeUid === user.uid) {
            const nextTurn = b.turnNumber + 1;
            const nextUid = nextAliveUid(nextOrder, nextPlayers, user.uid);
            const fuse = bombFuseMs(b.config.pace, nextTurn, aliveList.length);
            patch['bomb.activeUid'] = nextUid;
            patch['bomb.turnNumber'] = nextTurn;
            patch['bomb.fuseMs'] = fuse;
            patch['bomb.turnEndsAt'] = Date.now() + fuse;
          }
          patch['bomb.feed'] = [...(b.feed ?? []), msg].slice(-40);
        }
      }
      tx.update(ref, patch);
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

export async function inviteToPlay(user: RequestUser, id: string, rawFriendOrList: unknown) {
  const rawList = Array.isArray(rawFriendOrList) ? rawFriendOrList : [rawFriendOrList];
  const friendIds = Array.from(
    new Set(
      rawList
        .map((x) => (typeof x === 'string' ? x.trim() : ''))
        .filter(Boolean)
    )
  ).slice(0, 12);
  if (!friendIds.length) throw new ApiError(400, 'Missing friend to invite');
  const { ref, d } = await load(id);
  mustPlay(d, user.uid);
  if (d.status === 'done') throw new ApiError(409, 'This match is already over');
  const targets = friendIds.filter((fid) => fid !== user.uid && !d.players.includes(fid));
  if (!targets.length) throw new ApiError(409, 'They are already in this lobby');

  const mergedInvited = Array.from(new Set([...(d.invitedUids ?? []), ...(d.invitee ? [d.invitee] : []), ...targets]));
  await ref.update({
    invitedUids: mergedInvited,
    ...(mergedInvited.length > 1 ? { invitee: null } : {}),
  });

  await Promise.all(
    targets.map((friendId) =>
      enqueueNotification({
        userId: friendId,
        type: 'game-invite',
        payload: {
          from: user.uid,
          fromDisplayName: nameOf(user),
          playId: id,
          game: d.game,
          style: d.style,
        },
      })
    )
  );
}

export async function setPlayVisibility(user: RequestUser, id: string, isPublic: boolean) {
  const { ref, d } = await load(id);
  if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can change privacy');
  if (d.status !== 'open') throw new ApiError(409, 'Match has already started');
  await ref.update({
    isPublic: Boolean(isPublic),
    ...(isPublic ? { invitee: null } : {}),
  });
}

const cleanBotLevel = (raw: unknown): BotLevel =>
  raw === 'easy' || raw === 'sharp' ? raw : 'steady';

export async function switchPlayToBot(user: RequestUser, id: string, rawBot?: unknown) {
  const ref = adminDb.collection(PLAYS).doc(id);
  const level = cleanBotLevel(rawBot);
  let alreadyFinished = false;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can switch to a bot');
    if (d.players.length > 1) throw new ApiError(409, 'Another player already joined this lobby');
    if (d.status !== 'open') throw new ApiError(409, 'This lobby is no longer open');

    const now = Date.now();
    const basePatch: Patch = {
      style: 'bot',
      bot: level,
      status: 'live',
      invitee: null,
      invitedUids: [],
      isPublic: false,
      absentClosesAt: null,
    };

    if (d.game === 'bomb' && d.bomb) {
      if (d.style !== 'party' || d.bomb.phase !== 'lobby') {
        throw new ApiError(409, 'This room is no longer in the lobby');
      }
      const cfg = { ...d.bomb.config, maxPlayers: 2, visibility: 'public' as const };
      const label = level === 'easy' ? 'Easy bot' : level === 'sharp' ? 'Sharp bot' : 'Steady bot';
      const picked = pickBombSyllable(0, '', (m) => randomInt(m));
      const fuseMs = bombFuseMs(cfg.pace, 0, 2);
      const nextBomb = {
        ...d.bomb,
        config: cfg,
        passcodeHash: null,
        players: {
          [user.uid]: d.bomb.players[user.uid] ?? defaultBombPlayer(cfg.startingHearts),
          [BOMB_BOT_UID]: defaultBombPlayer(cfg.startingHearts),
        },
        turnOrder: [user.uid, BOMB_BOT_UID],
        activeUid: user.uid,
        phase: 'live' as const,
        syllable: picked.syllable,
        tier: picked.tier,
        fuseMs,
        startedAt: now,
        turnEndsAt: now + fuseMs,
        feed: [makeBombFeed('system', 'system', `Vs ${label} — type a word with “${picked.syllable}”!`, picked.syllable)],
      };
      tx.update(ref, {
        ...basePatch,
        [`names.${BOMB_BOT_UID}`]: label,
        bomb: nextBomb,
      });
      return;
    }

    const canBotPvp =
      d.style === 'pvp' &&
      (d.game === 'rack' ||
        d.game === 'trail' ||
        d.game === 'splice' ||
        d.game === 'crossword' ||
        d.game === 'flags' ||
        d.game === 'outline' ||
        d.game === 'atlas' ||
        d.game === 'etymology' ||
        d.game === 'language' ||
        d.game === 'phrasebook' ||
        d.game === 'wordsearch' ||
        d.game === 'connections' ||
        (d.game === 'quiz' && Boolean(d.quiz)) ||
        (d.game === 'asks' && d.variant !== 'open'));

    if (!canBotPvp) {
      throw new ApiError(400, 'Bot matches are not available for this game');
    }

    if (d.game === 'asks') {
      basePatch[`secrets.${user.uid}`] = asksSecretFor(d.seed);
      basePatch.pendingSecret = null;
    } else if (!d.startedAt[user.uid]) {
      basePatch[`startedAt.${user.uid}`] = now;
    }

    if (d.finishedAt[user.uid]) {
      alreadyFinished = true;
    }

    tx.update(ref, basePatch);
  });

  if (alreadyFinished) {
    await maybeFinalize(id);
  }
}

export async function switchPlayToSolo(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  let alreadyFinished = false;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can switch to solo');
    if (d.players.length > 1) throw new ApiError(409, 'Another player already joined this lobby');
    if (d.status !== 'open') throw new ApiError(409, 'This lobby is no longer open');

    const canSolo =
      (d.style === 'pvp' || d.style === 'coop' || d.style === 'party') &&
      (d.game === 'rack' ||
        d.game === 'trail' ||
        d.game === 'splice' ||
        d.game === 'crossword' ||
        d.game === 'flags' ||
        d.game === 'outline' ||
        d.game === 'atlas' ||
        d.game === 'etymology' ||
        d.game === 'language' ||
        d.game === 'phrasebook' ||
        d.game === 'wordsearch' ||
        d.game === 'connections' ||
        (d.game === 'quiz' && Boolean(d.quiz)) ||
        (d.game === 'asks' && d.variant !== 'open'));

    if (!canSolo) {
      throw new ApiError(400, 'Solo mode is not available for this lobby');
    }

    const now = Date.now();
    const basePatch: Patch = {
      style: 'solo',
      bot: null,
      status: 'live',
      invitee: null,
      invitedUids: [],
      isPublic: false,
      absentClosesAt: null,
    };

    if (d.game === 'asks') {
      basePatch[`secrets.${user.uid}`] = asksSecretFor(d.seed);
      basePatch.pendingSecret = null;
    } else if (!d.startedAt[user.uid]) {
      basePatch[`startedAt.${user.uid}`] = now;
    }

    if (d.finishedAt[user.uid]) {
      alreadyFinished = true;
    }

    tx.update(ref, basePatch);
  });

  if (alreadyFinished) {
    await maybeFinalize(id);
  }
}

export async function startPlay(user: RequestUser, id: string) {
  const { ref, d } = await load(id);
  mustPlay(d, user.uid);
  if (d.startedAt[user.uid]) return;
  await ref.update({ [`startedAt.${user.uid}`]: Date.now() });
  if (d.style === 'pvp' || d.style === 'coop') {
    const other = d.players.find((p) => p !== user.uid);
    if (other && !d.finishedAt[other]) {
      await enqueueNotification({
        userId: other,
        type: 'match-update',
        payload: {
          from: user.uid,
          fromDisplayName: nameOf(user),
          playId: id,
          game: d.game,
          title: `${nameOf(user)} started playing!`,
          summary: `${playGameName(d.game)} is live — jump in now.`,
        },
      }).catch(() => undefined);
    }
  }
}

export async function submitWord(user: RequestUser, id: string, raw: string) {
  const word = String(raw ?? '').toLowerCase().trim();
  const { ref, d } = await load(id);
  mustPlay(d, user.uid);
  if (d.game === 'asks' || d.game === 'speed' || d.game === 'crossword' || d.game === 'imposter' || d.game === 'taboo' || d.game === 'flags' || d.game === 'outline' || d.game === 'atlas' || d.game === 'etymology' || d.game === 'language' || d.game === 'phrasebook' || d.game === 'wordsearch' || d.game === 'quiz' || d.game === 'bomb' || d.game === 'connections' || d.game === 'wavelength' || d.game === 'spymaster') throw new ApiError(400, 'Wrong game');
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

export async function submitFlagAnswer(
  user: RequestUser,
  id: string,
  index: number,
  rawGuess: unknown,
  rawElapsedMs: unknown,
  hintUsedRaw: unknown
) {
  const ref = adminDb.collection(PLAYS).doc(id);
  const guess = String(rawGuess ?? '').trim().slice(0, 80);
  const hintUsed = hintUsedRaw === true;
  const elapsedMs = Math.max(0, Math.min(60_000, Math.round(Number(rawElapsedMs) || 0)));

  let result: { entry: FlagAnswerLog; correctCode: string; correctName: string; fact: string } | null = null;
  let finishedNow = false;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'flags' || !d.flags) throw new ApiError(404, 'Flag game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    const prev = d.flags.answers[user.uid] ?? [];
    if (index !== prev.length || index < 0 || index >= d.flags.count) {
      throw new ApiError(409, 'Out of sync — refreshing', { code: 'out_of_sync' });
    }
    const deck = buildFlagDeck(d.seed, d.flags.region, d.flags.count);
    const target = deck[index];
    if (!target) throw new ApiError(400, 'Invalid card index');

    const correct =
      d.flags.inputMode === 'choices'
        ? guess.toUpperCase() === target.code || matchesCountryName(guess, target)
        : matchesCountryName(guess, target);

    let streakBefore = 0;
    for (let i = prev.length - 1; i >= 0; i--) {
      if (prev[i].correct) streakBefore++;
      else break;
    }

    const points = flagRoundPoints(correct, elapsedMs, streakBefore, hintUsed, d.flags.inputMode);
    const entry: FlagAnswerLog = { code: target.code, guess, correct, elapsedMs, hintUsed, points };
    const nextAnswers = [...prev, entry];
    const patch: Patch = { [`flags.answers.${user.uid}`]: nextAnswers };
    if (index + 1 >= deck.length) {
      patch[`finishedAt.${user.uid}`] = Date.now();
      finishedNow = true;
    }
    tx.update(ref, patch);
    result = { entry, correctCode: target.code, correctName: target.name, fact: target.fact };
  });

  if (finishedNow) await maybeFinalize(id);
  return result!;
}

export async function unlockOutlineHint(user: RequestUser, id: string, index: number) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'outline' || !d.outline) throw new ApiError(404, 'Outline game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    const deck = buildOutlineDeck(d.seed, d.outline.region, d.outline.count, d.outline.difficulty ?? 'standard');
    const target = deck[index];
    if (!target) throw new ApiError(400, 'Invalid round index');
    const rounds = [...(d.outline.rounds[user.uid] ?? [])];
    if (index === rounds.length) {
      rounds.push({ code: target.code, guesses: [], hintsUsed: 1, solved: false, points: 0 });
    } else if (
      index === rounds.length - 1 &&
      !rounds[index].solved &&
      !rounds[index].skipped &&
      rounds[index].guesses.length < OUTLINE_MAX_TRIES
    ) {
      rounds[index] = { ...rounds[index], hintsUsed: Math.min(3, rounds[index].hintsUsed + 1) };
    } else {
      throw new ApiError(409, 'Round already finished');
    }
    tx.update(ref, { [`outline.rounds.${user.uid}`]: rounds });
  });
}

export async function skipOutlineRound(user: RequestUser, id: string, index: number) {
  const ref = adminDb.collection(PLAYS).doc(id);
  let finishedNow = false;
  let roundResult: OutlineRoundLog | null = null;
  let reveal: { code: string; name: string; capital: string; region: string; fact: string } | null = null;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'outline' || !d.outline) throw new ApiError(404, 'Outline game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    const deck = buildOutlineDeck(d.seed, d.outline.region, d.outline.count, d.outline.difficulty ?? 'standard');
    const target = deck[index];
    if (!target) throw new ApiError(400, 'Invalid round index');

    const rounds = [...(d.outline.rounds[user.uid] ?? [])];
    let cur: OutlineRoundLog;
    if (index === rounds.length) {
      cur = { code: target.code, guesses: [], hintsUsed: 0, solved: false, skipped: true, points: 0 };
      rounds.push(cur);
    } else if (
      index === rounds.length - 1 &&
      !rounds[index].solved &&
      !rounds[index].skipped &&
      rounds[index].guesses.length < OUTLINE_MAX_TRIES
    ) {
      cur = { ...rounds[index], solved: false, skipped: true, points: 0 };
      rounds[index] = cur;
    } else {
      throw new ApiError(409, 'Round already finished');
    }
    reveal = {
      code: target.code,
      name: target.name,
      capital: target.commonCapital ?? target.capital,
      region: target.region,
      fact: target.fact,
    };
    const patch: Patch = { [`outline.rounds.${user.uid}`]: rounds };
    if (index + 1 >= deck.length) {
      patch[`finishedAt.${user.uid}`] = Date.now();
      finishedNow = true;
    }
    tx.update(ref, patch);
    roundResult = cur;
  });

  if (finishedNow) await maybeFinalize(id);
  return { round: roundResult!, reveal };
}

export async function submitOutlineGuess(user: RequestUser, id: string, index: number, rawGuess: unknown) {
  const ref = adminDb.collection(PLAYS).doc(id);
  const guessText = String(rawGuess ?? '').trim().slice(0, 80);
  let finishedNow = false;
  let roundResult: OutlineRoundLog | null = null;
  let reveal: { code: string; name: string; capital: string; region: string; fact: string } | null = null;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'outline' || !d.outline) throw new ApiError(404, 'Outline game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    const deck = buildOutlineDeck(d.seed, d.outline.region, d.outline.count, d.outline.difficulty ?? 'standard');
    const target = deck[index];
    if (!target) throw new ApiError(400, 'Invalid round index');

    const rounds = [...(d.outline.rounds[user.uid] ?? [])];
    let cur: OutlineRoundLog;
    if (index === rounds.length) {
      cur = { code: target.code, guesses: [], hintsUsed: 0, solved: false, points: 0 };
      rounds.push(cur);
    } else if (
      index === rounds.length - 1 &&
      !rounds[index].solved &&
      !rounds[index].skipped &&
      rounds[index].guesses.length < OUTLINE_MAX_TRIES
    ) {
      cur = { ...rounds[index], guesses: [...rounds[index].guesses] };
      rounds[index] = cur;
    } else {
      throw new ApiError(409, 'Out of sync — refreshing', { code: 'out_of_sync' });
    }

    const ev = evaluateOutlineGuess(guessText, target);
    if (!ev.code) throw new ApiError(400, 'Pick a country from the list');
    if (cur.guesses.some((g) => g.code === ev.code)) {
      throw new ApiError(400, 'Already guessed that country');
    }

    cur.guesses.push(ev);
    const roundDone = ev.correct || cur.guesses.length >= OUTLINE_MAX_TRIES;
    if (roundDone) {
      cur.solved = ev.correct;
      cur.points = outlineRoundPoints(ev.correct, cur.guesses.length, cur.hintsUsed);
      reveal = { code: target.code, name: target.name, capital: target.capital, region: target.region, fact: target.fact };
    }
    const patch: Patch = { [`outline.rounds.${user.uid}`]: rounds };
    if (roundDone && index + 1 >= deck.length) {
      patch[`finishedAt.${user.uid}`] = Date.now();
      finishedNow = true;
    }
    tx.update(ref, patch);
    roundResult = cur;
  });

  if (finishedNow) await maybeFinalize(id);
  return { round: roundResult!, reveal };
}

/* ── Atlas Spin (borderless 2-color globe) ────────────────────────────── */

export async function submitAtlasSpot(
  user: RequestUser,
  id: string,
  index: number,
  lat: number,
  lon: number
): Promise<{ round: AtlasRoundLog }> {
  const ref = adminDb.collection(PLAYS).doc(id);
  let finishedNow = false;
  let roundResult: AtlasRoundLog | null = null;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'atlas' || !d.atlas || d.atlas.mode !== 'spot') {
      throw new ApiError(404, 'Atlas Spot game not found');
    }
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    const deck = buildAtlasDeck(d.seed, d.atlas.region, d.atlas.count);
    const prev = d.atlas.rounds[user.uid] ?? [];
    if (index !== prev.length || index < 0 || index >= deck.length) {
      throw new ApiError(409, 'Out of sync — refreshing', { code: 'out_of_sync' });
    }
    const target = deck[index];
    if (!target) throw new ApiError(400, 'Invalid stop index');

    const spot = evaluateAtlasSpot(lat, lon, target);
    const round: AtlasRoundLog = { code: target.code, points: spot.points, spot };
    const nextRounds = [...prev, round];
    const patch: Patch = { [`atlas.rounds.${user.uid}`]: nextRounds };
    if (index + 1 >= deck.length) {
      patch[`finishedAt.${user.uid}`] = Date.now();
      finishedNow = true;
    }
    tx.update(ref, patch);
    roundResult = round;
  });

  if (finishedNow) await maybeFinalize(id);
  return { round: roundResult! };
}

export async function submitAtlasCapital(
  user: RequestUser,
  id: string,
  index: number,
  rawGuess: unknown,
  rawElapsedMs: unknown
): Promise<{ round: AtlasRoundLog }> {
  const ref = adminDb.collection(PLAYS).doc(id);
  const guess = String(rawGuess ?? '').trim().slice(0, 80);
  const elapsedMs = Math.max(0, Math.min(60_000, Math.round(Number(rawElapsedMs) || 0)));
  let finishedNow = false;
  let roundResult: AtlasRoundLog | null = null;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'atlas' || !d.atlas || d.atlas.mode !== 'capitals') {
      throw new ApiError(404, 'Atlas Capitals game not found');
    }
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    const deck = buildAtlasDeck(d.seed, d.atlas.region, d.atlas.count);
    const prev = d.atlas.rounds[user.uid] ?? [];
    if (index !== prev.length || index < 0 || index >= deck.length) {
      throw new ApiError(409, 'Out of sync — refreshing', { code: 'out_of_sync' });
    }
    const target = deck[index];
    if (!target) throw new ApiError(400, 'Invalid stop index');

    let streakBefore = 0;
    for (let i = prev.length - 1; i >= 0; i--) {
      if (prev[i].capital?.correct) streakBefore++;
      else break;
    }

    const capital = evaluateAtlasCapital(guess, target, d.atlas.inputMode, elapsedMs, streakBefore);
    const round: AtlasRoundLog = { code: target.code, points: capital.points, capital };
    const nextRounds = [...prev, round];
    const patch: Patch = { [`atlas.rounds.${user.uid}`]: nextRounds };
    if (index + 1 >= deck.length) {
      patch[`finishedAt.${user.uid}`] = Date.now();
      finishedNow = true;
    }
    tx.update(ref, patch);
    roundResult = round;
  });

  if (finishedNow) await maybeFinalize(id);
  return { round: roundResult! };
}

/* ── Rootline (verified etymology) ────────────────────────────────────── */

export async function unlockEtymologyHint(user: RequestUser, id: string, index: number) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'etymology' || !d.etymology) throw new ApiError(404, 'Rootline game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    if (!Number.isInteger(index) || index < 0 || index >= d.etymology.count) {
      throw new ApiError(400, 'Invalid card index');
    }
    const prev = d.etymology.hints?.[user.uid] ?? [];
    if (prev.includes(index)) return;
    tx.update(ref, { [`etymology.hints.${user.uid}`]: [...prev, index] });
  });
}

export async function submitEtymologyAnswer(
  user: RequestUser,
  id: string,
  index: number,
  rawGuess: unknown,
  rawElapsedMs: unknown,
  hintUsedRaw: unknown
): Promise<{ answer: EtymologyAnswerLog }> {
  const ref = adminDb.collection(PLAYS).doc(id);
  const guess = String(rawGuess ?? '').trim().slice(0, 120);
  const elapsedMs = Math.max(0, Math.min(60_000, Math.round(Number(rawElapsedMs) || 0)));
  let finishedNow = false;
  let answerResult: EtymologyAnswerLog | null = null;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'etymology' || !d.etymology) throw new ApiError(404, 'Rootline game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    const deck = buildEtymologyDeck(d.seed, d.etymology.category, d.etymology.count);
    const prev = d.etymology.answers[user.uid] ?? [];
    if (index !== prev.length || index < 0 || index >= deck.length) {
      throw new ApiError(409, 'Out of sync — refreshing', { code: 'out_of_sync' });
    }
    const q = deck[index];
    if (!q) throw new ApiError(400, 'Invalid card index');

    let streakBefore = 0;
    for (let i = prev.length - 1; i >= 0; i--) {
      if (prev[i].correct) streakBefore++;
      else break;
    }

    const effectiveHint = hintUsedRaw === true || (d.etymology.hints?.[user.uid] ?? []).includes(index);
    const answer = evaluateEtymologyAnswer(q, guess, elapsedMs, streakBefore, effectiveHint, d.etymology.inputMode);
    const nextAnswers = [...prev, answer];
    const patch: Patch = { [`etymology.answers.${user.uid}`]: nextAnswers };
    if (index + 1 >= deck.length) {
      patch[`finishedAt.${user.uid}`] = Date.now();
      finishedNow = true;
    }
    tx.update(ref, patch);
    answerResult = answer;
  });

  if (finishedNow) await maybeFinalize(id);
  return { answer: answerResult! };
}

/* ── Foreign Press (language identification) ──────────────────────────── */

export async function unlockLanguageHint(user: RequestUser, id: string, index: number) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'language' || !d.language) throw new ApiError(404, 'Foreign Press game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    if (!Number.isInteger(index) || index < 0 || index >= d.language.count) {
      throw new ApiError(400, 'Invalid card index');
    }
    const key = String(index);
    const cur = d.language.hints?.[user.uid]?.[key] ?? 0;
    if (cur >= 2) return;
    tx.update(ref, { [`language.hints.${user.uid}.${key}`]: cur + 1 });
  });
}

export async function submitLanguageAnswer(
  user: RequestUser,
  id: string,
  index: number,
  rawGuess: unknown,
  rawElapsedMs: unknown,
  hintsUsedRaw: unknown
): Promise<{ answer: LanguageAnswerLog }> {
  const ref = adminDb.collection(PLAYS).doc(id);
  const guess = String(rawGuess ?? '').trim().slice(0, 80);
  const elapsedMs = Math.max(0, Math.min(60_000, Math.round(Number(rawElapsedMs) || 0)));
  let finishedNow = false;
  let answerResult: LanguageAnswerLog | null = null;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'language' || !d.language) throw new ApiError(404, 'Foreign Press game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    const deck = buildLanguageDeck(d.seed, d.language.tier, d.language.format, d.language.count);
    const prev = d.language.answers[user.uid] ?? [];
    if (index !== prev.length || index < 0 || index >= deck.length) {
      throw new ApiError(409, 'Out of sync — refreshing', { code: 'out_of_sync' });
    }
    const card = deck[index];
    const target = card ? LANGUAGE_BY_CODE.get(card.code) : undefined;
    if (!card || !target) throw new ApiError(400, 'Invalid card index');

    const presentation: LanguagePresentation = d.language.presentation === 'print' ? 'print' : 'radio';
    const skipped = isLanguageSkip(guess);
    const correct = !skipped && (guess.toLowerCase() === target.code.toLowerCase() || matchesLanguageName(guess, target));
    let streakBefore = 0;
    for (let i = prev.length - 1; i >= 0; i--) {
      if (prev[i].correct) streakBefore++;
      else break;
    }

    const serverHints = d.language.hints?.[user.uid]?.[String(index)] ?? 0;
    const effectiveHints = Math.max(0, Math.min(2, Math.max(Math.round(Number(hintsUsedRaw) || 0), serverHints)));
    const points = languageRoundPoints(correct, elapsedMs, streakBefore, effectiveHints, presentation);
    const pureEar = correct && presentation === 'radio' && effectiveHints === 0;
    const answer: LanguageAnswerLog = {
      code: card.code,
      guess,
      correct,
      hintsUsed: effectiveHints,
      elapsedMs,
      points,
      ...(skipped ? { skipped: true } : {}),
      ...(pureEar ? { pureEar: true } : {}),
    };
    const nextAnswers = [...prev, answer];
    const patch: Patch = { [`language.answers.${user.uid}`]: nextAnswers };
    if (index + 1 >= deck.length) {
      patch[`finishedAt.${user.uid}`] = Date.now();
      finishedNow = true;
    }
    tx.update(ref, patch);
    answerResult = answer;
  });

  if (finishedNow) await maybeFinalize(id);
  return { answer: answerResult! };
}

/* ── Phrasebook (Greek & Spanish linguistic learning) ─────────────────── */

export async function unlockPhrasebookHint(user: RequestUser, id: string, index: number) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'phrasebook' || !d.phrasebook) throw new ApiError(404, 'Phrasebook game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your lesson is already over');
    if (!Number.isInteger(index) || index < 0 || index >= d.phrasebook.count) {
      throw new ApiError(400, 'Invalid card index');
    }
    const prev = d.phrasebook.hints?.[user.uid] ?? [];
    if (prev.includes(index)) return;
    tx.update(ref, { [`phrasebook.hints.${user.uid}`]: [...prev, index] });
  });
}

export async function submitPhrasebookAnswer(
  user: RequestUser,
  id: string,
  index: number,
  rawGuess: unknown,
  rawElapsedMs: unknown,
  hintUsedRaw: unknown
): Promise<{ answer: PhrasebookAnswerLog }> {
  const ref = adminDb.collection(PLAYS).doc(id);
  const guess = String(rawGuess ?? '').trim().slice(0, 220);
  const elapsedMs = Math.max(0, Math.min(180_000, Math.round(Number(rawElapsedMs) || 0)));
  let finishedNow = false;
  let answerResult: PhrasebookAnswerLog | null = null;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'phrasebook' || !d.phrasebook) throw new ApiError(404, 'Phrasebook game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your lesson is already over');
    const deck = buildPhrasebookDeck(d.seed, d.phrasebook.lang, d.phrasebook.tier, d.phrasebook.focus, d.phrasebook.count);
    const prev = d.phrasebook.answers[user.uid] ?? [];
    if (index !== prev.length || index < 0 || index >= deck.length) {
      throw new ApiError(409, 'Out of sync — refreshing', { code: 'out_of_sync' });
    }
    const exercise = deck[index];
    if (!exercise) throw new ApiError(400, 'Invalid card index');

    let streakBefore = 0;
    for (let i = prev.length - 1; i >= 0; i--) {
      if (prev[i].correct) streakBefore++;
      else break;
    }

    const effectiveHint = hintUsedRaw === true || (d.phrasebook.hints?.[user.uid] ?? []).includes(index);
    const answer = evaluatePhrasebookAnswer(exercise, guess, elapsedMs, streakBefore, effectiveHint);
    const nextAnswers = [...prev, answer];
    const patch: Patch = { [`phrasebook.answers.${user.uid}`]: nextAnswers };
    if (index + 1 >= deck.length) {
      patch[`finishedAt.${user.uid}`] = Date.now();
      finishedNow = true;
    }
    tx.update(ref, patch);
    answerResult = answer;
  });

  if (finishedNow) await maybeFinalize(id);
  return { answer: answerResult! };
}

/* ── Word Search (classic newsstand Sopa de Letras) ───────────────────── */

export async function unlockWordSearchHint(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wordsearch' || !d.wordsearch) throw new ApiError(404, 'Word Search game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    const cur = d.wordsearch.hints?.[user.uid] ?? 0;
    tx.update(ref, { [`wordsearch.hints.${user.uid}`]: cur + 1 });
  });
}

export async function submitWordSearchWord(
  user: RequestUser,
  id: string,
  rawWord: unknown
): Promise<{ ok: boolean; word?: string; done?: boolean }> {
  const word = String(rawWord ?? '').trim().toUpperCase();
  const ref = adminDb.collection(PLAYS).doc(id);
  let finishedNow = false;
  let foundNow = false;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wordsearch' || !d.wordsearch) throw new ApiError(404, 'Word Search game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');
    const puzzle = generateWordSearch(d.seed, d.wordsearch.size, d.wordsearch.themeId);
    if (!puzzle.words.includes(word)) return;

    const myFound = d.wordsearch.found?.[user.uid] ?? [];
    if (d.style === 'coop') {
      const teamFound = new Set(Object.values(d.wordsearch.found ?? {}).flat());
      if (teamFound.has(word)) return;
      const nextMine = [...myFound, word];
      teamFound.add(word);
      const patch: Patch = { [`wordsearch.found.${user.uid}`]: nextMine };
      if (teamFound.size >= puzzle.words.length) {
        const now = Date.now();
        for (const p of d.players) patch[`finishedAt.${p}`] = d.finishedAt[p] ?? now;
        finishedNow = true;
      }
      tx.update(ref, patch);
      foundNow = true;
    } else {
      if (myFound.includes(word)) return;
      const nextMine = [...myFound, word];
      const patch: Patch = { [`wordsearch.found.${user.uid}`]: nextMine };
      if (nextMine.length >= puzzle.words.length) {
        patch[`finishedAt.${user.uid}`] = Date.now();
        finishedNow = true;
      }
      tx.update(ref, patch);
      foundNow = true;
    }
  });

  if (finishedNow) await maybeFinalize(id);
  return { ok: foundNow, word: foundNow ? word : undefined, done: finishedNow };
}

/* ── Headlines (4×4 Connections) solo, bot & 1v1 duel ─────────────────── */

function emptyConnectionsRun(): ConnectionsRunRecord {
  return {
    solvedTiers: [],
    mistakes: 0,
    guesses: [],
    hintGroupTier: null,
    hintWords: null,
    score: 0,
    elapsedMs: 0,
    won: false,
    finishedAt: null,
  };
}

export async function submitConnectionsGuess(user: RequestUser, id: string, rawWords: unknown) {
  const words = Array.isArray(rawWords) ? rawWords.map((w) => String(w ?? '')) : [];
  const ref = adminDb.collection(PLAYS).doc(id);
  let finishedNow = false;
  let result:
    | { ok: true; matchedTier: 0 | 1 | 2 | 3; group: { tier: 0 | 1 | 2 | 3; title: string; words: [string, string, string, string] }; oneAway: false }
    | { ok: false; reason: string; oneAway: boolean; message: string } = {
    ok: false,
    reason: 'invalid',
    oneAway: false,
    message: 'Pick exactly 4 tiles.',
  };

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'connections' || !d.connections) throw new ApiError(404, 'Headlines game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');

    const puzzle = connectionsPuzzleById(d.connections.puzzleId) ?? connectionsPuzzleForSeed(d.seed);
    const prevRun = d.connections.runs[user.uid] ?? emptyConnectionsRun();
    const evalRes = evaluateConnectionsGuess(puzzle, words, prevRun.solvedTiers, prevRun.guesses);
    const now = Date.now();
    const startedAt = d.startedAt[user.uid] ?? now;

    if (!evalRes.ok && (evalRes.reason === 'invalid' || evalRes.reason === 'duplicate')) {
      result = { ok: false, reason: evalRes.reason, oneAway: false, message: evalRes.message };
      return;
    }

    const sortedFour = [...words]
      .map((w) => w.toUpperCase().trim())
      .slice(0, 4) as [string, string, string, string];

    const nextSolved = evalRes.ok
      ? [...prevRun.solvedTiers, evalRes.matchedTier]
      : [...prevRun.solvedTiers];
    const nextMistakes = evalRes.ok ? prevRun.mistakes : prevRun.mistakes + 1;
    const won = nextSolved.length === 4;
    const done = won || nextMistakes >= CONNECTIONS_MAX_MISTAKES;
    const nextGuesses = [
      ...prevRun.guesses,
      {
        words: sortedFour,
        solvedTier: evalRes.ok ? evalRes.matchedTier : null,
        oneAway: !evalRes.ok && evalRes.oneAway,
        at: now,
      },
    ];
    const score = connectionsScore(nextSolved, nextMistakes, Boolean(prevRun.hintWords));
    const nextRun: ConnectionsRunRecord = {
      ...prevRun,
      solvedTiers: nextSolved,
      mistakes: nextMistakes,
      guesses: nextGuesses,
      score,
      elapsedMs: Math.max(0, now - startedAt),
      won,
      finishedAt: done ? now : null,
    };

    const patch: Patch = { [`connections.runs.${user.uid}`]: nextRun };
    if (!d.startedAt[user.uid]) patch[`startedAt.${user.uid}`] = startedAt;
    if (done) {
      patch[`finishedAt.${user.uid}`] = now;
      finishedNow = true;
    }
    tx.update(ref, patch);

    if (evalRes.ok) {
      result = { ok: true, matchedTier: evalRes.matchedTier, group: evalRes.group, oneAway: false };
    } else {
      result = { ok: false, reason: 'wrong', oneAway: evalRes.oneAway, message: evalRes.message };
    }
  });

  if (finishedNow) await maybeFinalize(id);
  return result;
}

export async function unlockConnectionsHint(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'connections' || !d.connections) throw new ApiError(404, 'Headlines game not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');

    const puzzle = connectionsPuzzleById(d.connections.puzzleId) ?? connectionsPuzzleForSeed(d.seed);
    const prevRun = d.connections.runs[user.uid] ?? emptyConnectionsRun();
    if (prevRun.hintWords) return;
    const hint = pickConnectionsHint(puzzle, prevRun.solvedTiers, `${d.seed}:${user.uid}`);
    if (!hint) return;
    const nextRun: ConnectionsRunRecord = {
      ...prevRun,
      hintGroupTier: hint.tier,
      hintWords: hint.words,
      score: connectionsScore(prevRun.solvedTiers, prevRun.mistakes, true),
    };
    const patch: Patch = { [`connections.runs.${user.uid}`]: nextRun };
    if (!d.startedAt[user.uid]) patch[`startedAt.${user.uid}`] = Date.now();
    tx.update(ref, patch);
  });
}

/* ── Pop Press (Quiz) solo/bot/1v1 & party room ───────────────────────── */

function defaultQuizPartyPlayer(): QuizPartyPlayerState {
  return {
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    fiftyFiftyUsed: false,
    totalElapsedMs: 0,
  };
}

export async function submitQuizAnswer(
  user: RequestUser,
  id: string,
  index: number,
  rawChoiceIndex: number,
  rawElapsedMs: unknown,
  doubledRaw: boolean,
  usedFiftyRaw: boolean,
) {
  const ref = adminDb.collection(PLAYS).doc(id);
  let finishedNow = false;
  let result: { entry: QuizAnswerLog; correctIndex: 0 | 1 | 2 | 3; quip: string } | null = null;

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'quiz' || !d.quiz) throw new ApiError(404, 'Quiz not found');
    mustPlay(d, user.uid);
    if (d.finishedAt[user.uid] || d.status === 'done') throw new ApiError(409, 'Your run is already over');

    const prevRun: QuizRunRecord = d.quiz.runs[user.uid] ?? {
      answers: [],
      score: 0,
      correctCount: 0,
      elapsedMs: 0,
      fiftyFiftyUsed: false,
      finishedAt: null,
    };

    if (index !== prevRun.answers.length || index < 0 || index >= d.quiz.deck.length) {
      throw new ApiError(409, 'Out of sync — refreshing', { code: 'out_of_sync' });
    }

    const q = quizQuestionById(d.quiz.deck[index]);
    if (!q) throw new ApiError(400, 'Invalid question index');

    const choiceIndex = Number.isInteger(rawChoiceIndex) && rawChoiceIndex >= 0 && rawChoiceIndex <= 3 ? rawChoiceIndex : -1;
    const budgetMs = d.quiz.setup.secondsPerQ * 1000;
    const elapsedMs = Math.max(0, Math.min(budgetMs, Math.round(Number(rawElapsedMs) || budgetMs)));
    const isFinal = index === d.quiz.deck.length - 1;
    const doubled = isFinal && doubledRaw;
    const usedFiftyFifty = usedFiftyRaw && !prevRun.fiftyFiftyUsed;

    const lastAnswer = prevRun.answers[prevRun.answers.length - 1];
    const streakBefore = lastAnswer ? lastAnswer.streakAfter : 0;
    const correct = choiceIndex === q.answerIndex;
    const points = quizQuestionPoints(correct, elapsedMs, d.quiz.setup.secondsPerQ, streakBefore, doubled);
    const streakAfter = correct ? streakBefore + 1 : 0;

    const entry: QuizAnswerLog = {
      questionId: q.id,
      choiceIndex,
      correct,
      elapsedMs,
      doubled,
      usedFiftyFifty,
      points,
      streakAfter,
    };

    const nextAnswers = [...prevRun.answers, entry];
    const nextRun: QuizRunRecord = {
      answers: nextAnswers,
      score: prevRun.score + points,
      correctCount: prevRun.correctCount + (correct ? 1 : 0),
      elapsedMs: prevRun.elapsedMs + elapsedMs,
      fiftyFiftyUsed: prevRun.fiftyFiftyUsed || usedFiftyFifty,
      finishedAt: index + 1 >= d.quiz.deck.length ? Date.now() : null,
    };

    const patch: Patch = { [`quiz.runs.${user.uid}`]: nextRun };
    if (!d.startedAt[user.uid]) patch[`startedAt.${user.uid}`] = Date.now();
    if (index + 1 >= d.quiz.deck.length) {
      patch[`finishedAt.${user.uid}`] = Date.now();
      finishedNow = true;
    }
    tx.update(ref, patch);
    result = { entry, correctIndex: q.answerIndex, quip: q.quip };
  });

  if (finishedNow) await maybeFinalize(id);
  return result!;
}

function fillMissingQuizPartyAnswers(d: PlayDoc, qp: QuizPartyState): { answers: Record<string, QuizPartyAnswer>; players: Record<string, QuizPartyPlayerState> } {
  const answers = { ...qp.answers };
  const players = { ...qp.players };
  const now = Date.now();
  const budgetMs = qp.setup.secondsPerQ * 1000;
  for (const uid of d.players) {
    if (answers[uid]) continue;
    answers[uid] = {
      choiceIndex: -1,
      elapsedMs: budgetMs,
      doubled: false,
      usedFiftyFifty: false,
      points: 0,
      correct: false,
      at: now,
    };
    const prev = players[uid] ?? defaultQuizPartyPlayer();
    players[uid] = {
      ...prev,
      streak: 0,
      totalElapsedMs: prev.totalElapsedMs + budgetMs,
    };
  }
  return { answers, players };
}

async function sweepQuizPartyQuestion(id: string, d: PlayDoc): Promise<boolean> {
  const qp = d.quizParty;
  if (d.game !== 'quiz' || !qp || qp.phase !== 'question' || !qp.questionEndsAt) return false;
  if (Date.now() < qp.questionEndsAt + 1500) return false;
  const ref = adminDb.collection(PLAYS).doc(id);
  return adminDb.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).data() as PlayDoc | undefined;
    const cqp = cur?.quizParty;
    if (!cur || !cqp || cqp.phase !== 'question' || !cqp.questionEndsAt) return false;
    if (Date.now() < cqp.questionEndsAt + 1500) return false;
    const filled = fillMissingQuizPartyAnswers(cur, cqp);
    tx.update(ref, {
      'quizParty.phase': 'reveal',
      'quizParty.answers': filled.answers,
      'quizParty.players': filled.players,
      'quizParty.revealEndsAt': Date.now() + 4500,
    });
    return true;
  });
}

export async function quizPartyUpdateConfig(user: RequestUser, id: string, rawConfig: unknown, passcode?: string | null) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'quiz' || !d.quizParty) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can change room rules');
    if (d.quizParty.phase !== 'lobby' && d.quizParty.phase !== 'podium') {
      throw new ApiError(409, 'Finish this round before changing rules');
    }
    const merged = cleanQuizSetup({
      ...d.quizParty.setup,
      ...(rawConfig && typeof rawConfig === 'object' ? rawConfig : {}),
    });
    const { passcode: mergedPass, ...persisted } = merged;
    const patch: Patch = {
      'quizParty.setup': persisted,
      'quizParty.isPublic': persisted.isPublic !== false,
    };
    if (persisted.isPublic !== false) {
      patch['quizParty.passcodeHash'] = null;
    } else {
      const raw = typeof passcode === 'string' && passcode.trim().length > 0 ? passcode.trim() : (mergedPass ?? '');
      if (raw) {
        patch['quizParty.passcodeHash'] = hashPasscode(raw);
      } else if (!d.quizParty.passcodeHash) {
        persisted.isPublic = true;
        patch['quizParty.setup'] = persisted;
        patch['quizParty.isPublic'] = true;
      }
    }
    tx.update(ref, patch);
  });
}

export async function quizPartyStart(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'quiz' || !d.quizParty) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can start the quiz');
    const qp = d.quizParty;
    if (qp.phase !== 'lobby' && qp.phase !== 'podium') {
      throw new ApiError(409, 'A round is already running');
    }
    if (d.players.length < QUIZ_MIN_PARTY) {
      throw new ApiError(409, `Need at least ${QUIZ_MIN_PARTY} players to start`);
    }
    const roundSeed = newSeed();
    const deck = buildQuizDeck(quizSeedHash(roundSeed), qp.setup);
    const players: Record<string, QuizPartyPlayerState> = {};
    for (const p of d.players) players[p] = defaultQuizPartyPlayer();
    const now = Date.now();
    tx.update(ref, {
      status: 'live',
      seed: roundSeed,
      'quizParty.phase': 'question',
      'quizParty.round': qp.startedAt ? (qp.round ?? 1) + 1 : 1,
      'quizParty.deck': deck,
      'quizParty.questionIndex': 0,
      'quizParty.questionEndsAt': now + qp.setup.secondsPerQ * 1000,
      'quizParty.revealEndsAt': 0,
      'quizParty.answers': {},
      'quizParty.fiftyBlots': {},
      'quizParty.players': players,
      'quizParty.startedAt': now,
      'quizParty.finishedAt': null,
    });
  });
}

export async function quizPartyUseFiftyFifty(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  let redacted: [number, number] = [0, 1];
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'quiz' || !d.quizParty) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const qp = d.quizParty;
    if (qp.phase !== 'question') throw new ApiError(409, 'Not accepting 50/50 right now');
    if (qp.answers[user.uid]) return;
    const prevPlayer = qp.players[user.uid] ?? defaultQuizPartyPlayer();
    const existing = qp.fiftyBlots?.[user.uid];
    if (existing) {
      redacted = existing;
      return;
    }
    if (prevPlayer.fiftyFiftyUsed) throw new ApiError(409, 'Already used your 50/50 Ink Blot');
    const q = quizQuestionById(qp.deck[qp.questionIndex]);
    if (!q) throw new ApiError(400, 'Question missing');
    redacted = fiftyFiftyEliminations(q, quizSeedHash(`${id}:${qp.round}:${qp.questionIndex}:${user.uid}`));
    tx.update(ref, {
      [`quizParty.fiftyBlots.${user.uid}`]: redacted,
      [`quizParty.players.${user.uid}.fiftyFiftyUsed`]: true,
    });
  });
  return { redacted };
}

export async function quizPartyAnswer(
  user: RequestUser,
  id: string,
  index: number,
  rawChoiceIndex: number,
  rawElapsedMs: unknown,
  doubledRaw: boolean,
  usedFiftyRaw: boolean,
) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'quiz' || !d.quizParty) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const qp = d.quizParty;
    if (qp.phase !== 'question') return;
    if (index !== qp.questionIndex) return;
    if (qp.answers[user.uid]) return;

    const q = quizQuestionById(qp.deck[qp.questionIndex]);
    if (!q) return;

    const choiceIndex = Number.isInteger(rawChoiceIndex) && rawChoiceIndex >= 0 && rawChoiceIndex <= 3 ? rawChoiceIndex : -1;
    const budgetMs = qp.setup.secondsPerQ * 1000;
    const serverElapsed = Math.max(0, Math.min(budgetMs, budgetMs - Math.max(0, qp.questionEndsAt - Date.now())));
    const clientElapsed = Number(rawElapsedMs);
    const elapsedMs = Number.isFinite(clientElapsed)
      ? Math.max(0, Math.min(budgetMs, Math.round(Math.max(clientElapsed, serverElapsed - 1500))))
      : serverElapsed;

    const prevPlayer = qp.players[user.uid] ?? defaultQuizPartyPlayer();
    const isFinal = qp.questionIndex === qp.deck.length - 1;
    const doubled = isFinal && doubledRaw;
    const usedFiftyFifty = Boolean(qp.fiftyBlots?.[user.uid]) || (usedFiftyRaw && !prevPlayer.fiftyFiftyUsed);
    const correct = choiceIndex === q.answerIndex;
    const points = quizQuestionPoints(correct, elapsedMs, qp.setup.secondsPerQ, prevPlayer.streak, doubled);
    const nextStreak = correct ? prevPlayer.streak + 1 : 0;

    const answer: QuizPartyAnswer = {
      choiceIndex,
      elapsedMs,
      doubled,
      usedFiftyFifty,
      points,
      correct,
      at: Date.now(),
    };
    const nextAnswers = { ...qp.answers, [user.uid]: answer };
    const nextPlayers = {
      ...qp.players,
      [user.uid]: {
        score: prevPlayer.score + points,
        streak: nextStreak,
        bestStreak: Math.max(prevPlayer.bestStreak, nextStreak),
        correctCount: prevPlayer.correctCount + (correct ? 1 : 0),
        fiftyFiftyUsed: prevPlayer.fiftyFiftyUsed || usedFiftyFifty,
        totalElapsedMs: prevPlayer.totalElapsedMs + elapsedMs,
      },
    };

    const allAnswered = d.players.every((p) => Boolean(nextAnswers[p]));
    if (allAnswered) {
      tx.update(ref, {
        'quizParty.phase': 'reveal',
        'quizParty.answers': nextAnswers,
        'quizParty.players': nextPlayers,
        'quizParty.revealEndsAt': Date.now() + 4500,
      });
    } else {
      tx.update(ref, {
        'quizParty.answers': nextAnswers,
        'quizParty.players': nextPlayers,
      });
    }
  });
}

export async function quizPartyReveal(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'quiz' || !d.quizParty) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const qp = d.quizParty;
    if (qp.phase !== 'question') return;
    const expired = Date.now() >= qp.questionEndsAt;
    if (!expired && d.createdBy !== user.uid) {
      throw new ApiError(403, 'Wait for the timer or everyone to lock in');
    }
    const filled = fillMissingQuizPartyAnswers(d, qp);
    tx.update(ref, {
      'quizParty.phase': 'reveal',
      'quizParty.answers': filled.answers,
      'quizParty.players': filled.players,
      'quizParty.revealEndsAt': Date.now() + 4500,
    });
  });
}

export async function quizPartyNext(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'quiz' || !d.quizParty) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const qp = d.quizParty;
    if (qp.phase !== 'reveal') return;
    const readyToAdvance = d.createdBy === user.uid || Date.now() >= qp.revealEndsAt;
    if (!readyToAdvance) {
      throw new ApiError(403, 'Only the host can skip ahead right now');
    }
    const nextIdx = qp.questionIndex + 1;
    if (nextIdx >= qp.deck.length) {
      tx.update(ref, {
        'quizParty.phase': 'podium',
        'quizParty.finishedAt': Date.now(),
        'quizParty.questionEndsAt': 0,
        'quizParty.revealEndsAt': 0,
      });
      return;
    }
    tx.update(ref, {
      'quizParty.phase': 'question',
      'quizParty.questionIndex': nextIdx,
      'quizParty.answers': {},
      'quizParty.fiftyBlots': {},
      'quizParty.questionEndsAt': Date.now() + qp.setup.secondsPerQ * 1000,
      'quizParty.revealEndsAt': 0,
    });
  });
}

export async function quizPartyKick(user: RequestUser, id: string, targetUid: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'quiz' || !d.quizParty) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can free a seat');
    if (targetUid === user.uid) return;
    if (d.quizParty.phase !== 'lobby' && d.quizParty.phase !== 'podium') {
      throw new ApiError(409, 'Wait until the quiz ends');
    }
    const nextPlayers = { ...d.quizParty.players };
    delete nextPlayers[targetUid];
    tx.update(ref, {
      players: d.players.filter((p) => p !== targetUid),
      activePlayers: (d.activePlayers ?? []).filter((p) => p !== targetUid),
      'quizParty.players': nextPlayers,
    });
  });
}

export async function quizPartyClaimHost(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'quiz' || !d.quizParty) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    if (d.createdBy === user.uid) return;
    if ((d.activePlayers ?? []).includes(d.createdBy)) {
      throw new ApiError(409, 'The host is still in the room');
    }
    tx.update(ref, { createdBy: user.uid });
  });
}

export interface QuizLobbySummary {
  id: string;
  hostId: string;
  hostName: string;
  playersCount: number;
  maxPlayers: number;
  category: string;
  count: number;
  secondsPerQ: number;
  hasPasscode: boolean;
  phase: 'lobby' | 'podium';
  createdAt: string;
}

/** Open Pop Press (Quiz) party rooms for /lobbies. Single-field equality filter so no composite index is required. */
export async function listOpenQuizLobbies(): Promise<QuizLobbySummary[]> {
  const snap = await adminDb.collection(PLAYS).where('game', '==', 'quiz').limit(80).get();
  const cutoff = Date.now() - 3 * 60 * 60 * 1000;
  const now = Date.now();
  const out: QuizLobbySummary[] = [];

  for (const doc of snap.docs) {
    const d = doc.data() as PlayDoc;
    const qp = d.quizParty;
    if (!qp || d.status === 'done') continue;
    if (qp.phase !== 'lobby' && qp.phase !== 'podium') continue;
    if (!d.players?.length) continue;
    const createdMs = Date.parse(d.createdAt ?? '');
    if (Number.isFinite(createdMs) && createdMs < cutoff) continue;
    if (d.absentClosesAt && now >= d.absentClosesAt && (d.activePlayers?.length ?? 0) === 0) continue;

    out.push({
      id: doc.id,
      hostId: d.createdBy,
      hostName: d.names?.[d.createdBy] ?? 'Host',
      playersCount: d.players.length,
      maxPlayers: qp.setup.maxPlayers,
      category: qp.setup.category,
      count: qp.setup.count,
      secondsPerQ: qp.setup.secondsPerQ,
      hasPasscode: Boolean(qp.passcodeHash),
      phase: qp.phase,
      createdAt: d.createdAt,
    });
  }

  out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return out;
}

/* ── Hot Type (Word Bomb) party & bot actions ─────────────────────────── */

function makeBombFeed(
  uid: string,
  kind: BombFeedEntry['kind'],
  text: string,
  syllable?: string,
  points?: number,
): BombFeedEntry {
  return {
    id: `${Date.now().toString(36)}-${randomInt(1000, 9999)}`,
    uid,
    kind,
    text,
    ...(syllable ? { syllable } : {}),
    ...(typeof points === 'number' ? { points } : {}),
    at: Date.now(),
  };
}

function applyBombExplosion(d: PlayDoc, b: BombServerState, victimUid: string, now: number): Patch {
  const players = { ...b.players };
  const victimPrev = players[victimUid] ?? defaultBombPlayer(b.config.startingHearts);
  const nextHearts = Math.max(0, victimPrev.hearts - 1);
  const stillAlive = nextHearts > 0;
  players[victimUid] = { ...victimPrev, hearts: nextHearts, alive: stillAlive, streak: 0 };

  const victimName = d.names[victimUid] ?? (victimUid === BOMB_BOT_UID ? 'Bot' : 'Player');
  const feedText = stillAlive
    ? `BOOM! ${victimName} lost a heart (${nextHearts} left).`
    : `BOOM! ${victimName} is out of the pressroom!`;
  const nextFeed = [...(b.feed ?? []), makeBombFeed(victimUid, 'boom', feedText, b.syllable)].slice(-40);

  const aliveList = b.turnOrder.filter((u) => players[u]?.alive);
  if (aliveList.length <= 1) {
    return {
      'bomb.players': players,
      'bomb.phase': 'over',
      'bomb.winnerUid': aliveList[0] ?? null,
      'bomb.activeUid': null,
      'bomb.turnEndsAt': 0,
      'bomb.finishedAt': now,
      'bomb.feed': nextFeed,
    };
  }

  const nextFails = b.consecutiveFails + 1;
  const swapSyllable = nextFails >= 2;
  const nextTurn = b.turnNumber + 1;
  const picked = swapSyllable
    ? pickBombSyllable(nextTurn, b.syllable, (m) => randomInt(m))
    : { syllable: b.syllable, tier: b.tier };
  const nextUid = nextAliveUid(b.turnOrder, players, victimUid);
  const nextFuse = bombFuseMs(b.config.pace, nextTurn, aliveList.length);

  return {
    'bomb.players': players,
    'bomb.turnNumber': nextTurn,
    'bomb.activeUid': nextUid,
    'bomb.syllable': picked.syllable,
    'bomb.tier': picked.tier,
    'bomb.consecutiveFails': swapSyllable ? 0 : nextFails,
    'bomb.fuseMs': nextFuse,
    'bomb.turnEndsAt': now + nextFuse,
    'bomb.feed': swapSyllable
      ? [...nextFeed, makeBombFeed('system', 'system', `Swapped slug to “${picked.syllable}”`, picked.syllable)].slice(-40)
      : nextFeed,
  };
}

function applyBombValidWord(
  d: PlayDoc,
  b: BombServerState,
  actorUid: string,
  word: string,
  now: number,
): { patch: Patch; points: number; clearedRack: boolean } {
  const players = { ...b.players };
  const prev = players[actorUid] ?? defaultBombPlayer(b.config.startingHearts);
  const remainingMs = Math.max(0, b.turnEndsAt - now);
  const basePts = scoreBombWord(word, b.tier, remainingMs, b.fuseMs, prev.streak);
  const alpha = applyAlphabetProgress(prev.lettersHit, word);
  const clearedRack = alpha.cleared;
  const bonusPts = clearedRack ? 300 : 0;
  const gainedHeart = clearedRack && prev.hearts < prev.maxHearts;
  const nextHearts = gainedHeart ? prev.hearts + 1 : prev.hearts;
  const points = basePts + bonusPts;
  const nextStreak = prev.streak + 1;

  players[actorUid] = {
    ...prev,
    hearts: nextHearts,
    wordsPlayed: prev.wordsPlayed + 1,
    score: prev.score + points,
    streak: nextStreak,
    bestStreak: Math.max(prev.bestStreak, nextStreak),
    lettersHit: alpha.nextLetters,
    racksCleared: prev.racksCleared + (clearedRack ? 1 : 0),
    longestWord: word.length > prev.longestWord.length ? word : prev.longestWord,
  };

  const actorName = d.names[actorUid] ?? (actorUid === BOMB_BOT_UID ? 'Bot' : 'Player');
  const nextFeed = [...(b.feed ?? []), makeBombFeed(actorUid, 'word', word.toUpperCase(), b.syllable, basePts)];
  if (clearedRack) {
    nextFeed.push(
      makeBombFeed(
        actorUid,
        'heart',
        gainedHeart ? `${actorName} cleared the rack! +1 ♥ & +300` : `${actorName} cleared the rack! +300`,
      ),
    );
  }

  const nextUsed = [...b.usedWords, word].slice(-600);
  const aliveList = b.turnOrder.filter((u) => players[u]?.alive);
  const nextTurn = b.turnNumber + 1;
  const nextUid = nextAliveUid(b.turnOrder, players, actorUid);
  const picked = pickBombSyllable(nextTurn, b.syllable, (m) => randomInt(m));
  const nextFuse = bombFuseMs(b.config.pace, nextTurn, aliveList.length);

  return {
    points,
    clearedRack,
    patch: {
      'bomb.players': players,
      'bomb.usedWords': nextUsed,
      'bomb.turnNumber': nextTurn,
      'bomb.activeUid': nextUid,
      'bomb.syllable': picked.syllable,
      'bomb.tier': picked.tier,
      'bomb.consecutiveFails': 0,
      'bomb.fuseMs': nextFuse,
      'bomb.turnEndsAt': now + nextFuse,
      'bomb.feed': nextFeed.slice(-40),
    },
  };
}

async function sweepBombTurn(id: string, d: PlayDoc): Promise<boolean> {
  const b = d.bomb;
  if (d.game !== 'bomb' || !b || b.phase !== 'live' || !b.activeUid || !b.turnEndsAt) return false;
  if (Date.now() < b.turnEndsAt + 600) return false;
  const ref = adminDb.collection(PLAYS).doc(id);
  return adminDb.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).data() as PlayDoc | undefined;
    const cb = cur?.bomb;
    if (!cur || !cb || cb.phase !== 'live' || !cb.activeUid || !cb.turnEndsAt) return false;
    if (Date.now() < cb.turnEndsAt + 600) return false;
    tx.update(ref, applyBombExplosion(cur, cb, cb.activeUid, Date.now()));
    return true;
  });
}

export async function bombUpdateConfig(user: RequestUser, id: string, rawConfig: unknown, passcode?: string | null) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'bomb' || !d.bomb) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can change rules');
    if (d.bomb.phase !== 'lobby' && d.bomb.phase !== 'over') {
      throw new ApiError(409, 'Wait for this round to finish');
    }
    const cfg = cleanBombConfig({
      ...d.bomb.config,
      ...(rawConfig && typeof rawConfig === 'object' ? rawConfig : {}),
    });
    const patch: Patch = { 'bomb.config': cfg };
    if (cfg.visibility === 'public') {
      patch['bomb.passcodeHash'] = null;
    } else if (typeof passcode === 'string' && passcode.trim().length > 0) {
      patch['bomb.passcodeHash'] = hashPasscode(passcode);
    } else if (!d.bomb.passcodeHash) {
      cfg.visibility = 'public';
      patch['bomb.config'] = cfg;
    }
    tx.update(ref, patch);
  });
}

export async function bombStart(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'bomb' || !d.bomb) throw new ApiError(404, 'Room not found');
    const isBotMatch = d.style === 'bot';
    if (!isBotMatch && d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can start');
    if (isBotMatch) mustPlay(d, user.uid);
    const b = d.bomb;
    if (b.phase !== 'lobby' && b.phase !== 'over') throw new ApiError(409, 'Round is already live');

    const seats = isBotMatch ? [user.uid, BOMB_BOT_UID] : cryptoShuffle(d.players);
    if (seats.length < BOMB_MIN_PARTY) throw new ApiError(409, `Need at least ${BOMB_MIN_PARTY} players to start`);
    const players: Record<string, BombServerState['players'][string]> = {};
    for (const u of seats) players[u] = defaultBombPlayer(b.config.startingHearts);

    const picked = pickBombSyllable(0, '', (m) => randomInt(m));
    const fuse = bombFuseMs(b.config.pace, 0, seats.length);
    const now = Date.now();
    tx.update(ref, {
      status: 'live',
      'bomb.phase': 'live',
      'bomb.round': b.startedAt ? (b.round ?? 1) + 1 : 1,
      'bomb.turnOrder': seats,
      'bomb.activeUid': seats[0],
      'bomb.turnNumber': 0,
      'bomb.syllable': picked.syllable,
      'bomb.tier': picked.tier,
      'bomb.fuseMs': fuse,
      'bomb.turnEndsAt': now + fuse,
      'bomb.consecutiveFails': 0,
      'bomb.usedWords': [],
      'bomb.players': players,
      'bomb.winnerUid': null,
      'bomb.startedAt': now,
      'bomb.finishedAt': null,
      'bomb.feed': [makeBombFeed('system', 'system', `Round started! Type a word with “${picked.syllable}”`, picked.syllable)],
    });
  });
}

export async function bombSubmitWord(user: RequestUser, id: string, rawWord: unknown) {
  const dict = await playDictionary();
  const ref = adminDb.collection(PLAYS).doc(id);
  let out:
    | { ok: true; word: string; points: number; clearedRack: boolean }
    | { ok: false; reason: string; message: string } = { ok: false, reason: 'not_turn', message: 'Not your turn.' };

  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'bomb' || !d.bomb) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const b = d.bomb;
    if (b.phase !== 'live' || b.activeUid !== user.uid) {
      out = { ok: false, reason: 'not_turn', message: 'Wait for your turn!' };
      return;
    }
    const now = Date.now();
    if (b.turnEndsAt && now > b.turnEndsAt + 600) {
      tx.update(ref, applyBombExplosion(d, b, user.uid, now));
      out = { ok: false, reason: 'timeout', message: 'Time ran out!' };
      return;
    }
    const check = validateBombWord(String(rawWord ?? ''), b.syllable, b.usedWords, dict);
    if (!check.ok) {
      out = { ok: false, reason: check.reason, message: check.message };
      return;
    }
    const res = applyBombValidWord(d, b, user.uid, check.word, now);
    tx.update(ref, res.patch);
    out = { ok: true, word: check.word, points: res.points, clearedRack: res.clearedRack };
  });

  return out;
}

export async function bombTickTimeout(user: RequestUser, id: string) {
  const { d } = await load(id);
  if (d.game !== 'bomb' || !d.bomb) throw new ApiError(404, 'Room not found');
  mustPlay(d, user.uid);
  await sweepBombTurn(id, d);
}

export async function bombBotStep(user: RequestUser, id: string) {
  const dict = await playDictionary();
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'bomb' || !d.bomb || d.style !== 'bot') throw new ApiError(404, 'Bot match not found');
    mustPlay(d, user.uid);
    const b = d.bomb;
    if (b.phase !== 'live' || b.activeUid !== BOMB_BOT_UID) return;
    const now = Date.now();
    const picked = pickBotBombWord(b.syllable, b.usedWords, dict, d.bot ?? 'steady', b.tier, () => randomInt(1_000_000) / 1_000_000);
    if (!picked) {
      tx.update(ref, applyBombExplosion(d, b, BOMB_BOT_UID, now));
      return;
    }
    const res = applyBombValidWord(d, b, BOMB_BOT_UID, picked, now);
    tx.update(ref, res.patch);
  });
}

export async function bombKick(user: RequestUser, id: string, targetUid: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'bomb' || !d.bomb) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can free a seat');
    if (targetUid === user.uid) return;
    if (d.bomb.phase !== 'lobby' && d.bomb.phase !== 'over') {
      throw new ApiError(409, 'Wait until the round ends');
    }
    const nextPlayers = { ...d.bomb.players };
    delete nextPlayers[targetUid];
    tx.update(ref, {
      players: d.players.filter((p) => p !== targetUid),
      activePlayers: (d.activePlayers ?? []).filter((p) => p !== targetUid),
      'bomb.turnOrder': d.bomb.turnOrder.filter((p) => p !== targetUid),
      'bomb.players': nextPlayers,
    });
  });
}

export async function bombClaimHost(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'bomb' || !d.bomb) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    if (d.createdBy === user.uid) return;
    if ((d.activePlayers ?? []).includes(d.createdBy)) {
      throw new ApiError(409, 'The host is still in the room');
    }
    tx.update(ref, { createdBy: user.uid });
  });
}

export interface BombLobbySummary {
  id: string;
  hostId: string;
  hostName: string;
  playersCount: number;
  maxPlayers: number;
  pace: BombConfig['pace'];
  startingHearts: 2 | 3;
  hasPasscode: boolean;
  phase: 'lobby' | 'over';
  createdAt: string;
}

/** Open Hot Type (Word Bomb) party rooms for /lobbies. Single-field equality filter so no composite index is required. */
export async function listOpenBombLobbies(): Promise<BombLobbySummary[]> {
  const snap = await adminDb.collection(PLAYS).where('game', '==', 'bomb').limit(80).get();
  const cutoff = Date.now() - 3 * 60 * 60 * 1000;
  const now = Date.now();
  const out: BombLobbySummary[] = [];

  for (const doc of snap.docs) {
    const d = doc.data() as PlayDoc;
    const b = d.bomb;
    if (!b || d.style !== 'party' || d.status === 'done') continue;
    if (b.phase !== 'lobby' && b.phase !== 'over') continue;
    if (!d.players?.length) continue;
    const createdMs = Date.parse(d.createdAt ?? '');
    if (Number.isFinite(createdMs) && createdMs < cutoff) continue;
    if (d.absentClosesAt && now >= d.absentClosesAt && (d.activePlayers?.length ?? 0) === 0) continue;

    out.push({
      id: doc.id,
      hostId: d.createdBy,
      hostName: d.names?.[d.createdBy] ?? 'Host',
      playersCount: d.players.length,
      maxPlayers: b.config.maxPlayers,
      pace: b.config.pace,
      startingHearts: b.config.startingHearts,
      hasPasscode: Boolean(b.passcodeHash),
      phase: b.phase,
      createdAt: d.createdAt,
    });
  }

  out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return out;
}

/* ── Dial In (Wavelength Spectrum) online party actions ───────────────── */

function resolveWavelengthReveal(
  d: PlayDoc,
  wl: WavelengthServerState,
  guesses: Record<string, number>,
): Patch {
  const card = wavelengthCardById(wl.currentCardId) ?? {
    id: 'fallback',
    category: 'Everyday Vibes' as const,
    left: 'Low',
    right: 'High',
  };
  const pointsAwarded: Record<string, number> = {};
  const nextScores: Record<string, number> = { ...wl.scores };
  const guessScoreList: number[] = [];

  for (const uid of d.players) {
    if (uid === wl.psychicUid) continue;
    const g = guesses[uid];
    if (typeof g !== 'number') {
      pointsAwarded[uid] = 0;
      continue;
    }
    const pts = wavelengthTargetScore(g, wl.target).points;
    pointsAwarded[uid] = pts;
    guessScoreList.push(pts);
    nextScores[uid] = (nextScores[uid] ?? 0) + pts;
  }

  if (wl.psychicUid) {
    const psychPts = wavelengthPsychicScore(guessScoreList);
    pointsAwarded[wl.psychicUid] = psychPts;
    nextScores[wl.psychicUid] = (nextScores[wl.psychicUid] ?? 0) + psychPts;
  }

  const result: WavelengthRoundResult = {
    round: wl.round,
    card,
    psychicUid: wl.psychicUid ?? d.createdBy,
    clue: wl.clue,
    target: wl.target,
    guesses,
    pointsAwarded,
  };

  return {
    'wavelength.phase': 'reveal',
    'wavelength.guesses': guesses,
    'wavelength.scores': nextScores,
    'wavelength.lastRound': result,
    'wavelength.history': [...(wl.history ?? []), result].slice(-12),
  };
}

export async function wlUpdateConfig(user: RequestUser, id: string, rawConfig: unknown, passcode?: string | null) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wavelength' || !d.wavelength) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can change rules');
    if (d.wavelength.phase !== 'lobby' && d.wavelength.phase !== 'podium') {
      throw new ApiError(409, 'Finish this game before changing rules');
    }
    const cfg = cleanWavelengthConfig({
      ...d.wavelength.config,
      ...(rawConfig && typeof rawConfig === 'object' ? rawConfig : {}),
    });
    const patch: Patch = { 'wavelength.config': cfg };
    if (cfg.visibility === 'public') {
      patch['wavelength.passcodeHash'] = null;
    } else if (typeof passcode === 'string' && passcode.trim().length > 0) {
      patch['wavelength.passcodeHash'] = hashPasscode(passcode);
    } else if (!d.wavelength.passcodeHash) {
      cfg.visibility = 'public';
      patch['wavelength.config'] = cfg;
    }
    tx.update(ref, patch);
  });
}

export async function wlStart(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wavelength' || !d.wavelength) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can start');
    const wl = d.wavelength;
    if (wl.phase !== 'lobby' && wl.phase !== 'podium') throw new ApiError(409, 'Game is already live');
    if (d.players.length < WAVELENGTH_MIN_PLAYERS) {
      throw new ApiError(409, `Need at least ${WAVELENGTH_MIN_PLAYERS} players to start`);
    }
    const order = cryptoShuffle(d.players);
    const drawn = drawWavelengthCard(wl.config.category, wl.usedCardIds, (m) => randomInt(m));
    const scores: Record<string, number> = {};
    for (const u of d.players) scores[u] = 0;

    tx.update(ref, {
      status: 'live',
      'wavelength.phase': 'clue',
      'wavelength.gameNum': (wl.gameNum ?? 0) + 1,
      'wavelength.round': 1,
      'wavelength.psychicOrder': order,
      'wavelength.psychicIndex': 0,
      'wavelength.psychicUid': order[0] ?? null,
      'wavelength.currentCardId': drawn.card.id,
      'wavelength.usedCardIds': drawn.usedCardIds.slice(-120),
      'wavelength.target': randomInt(10, 91),
      'wavelength.clue': '',
      'wavelength.redrewThisTurn': false,
      'wavelength.guesses': {},
      'wavelength.scores': scores,
      'wavelength.lastRound': null,
      'wavelength.history': [],
    });
  });
}

export async function wlRedrawCard(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wavelength' || !d.wavelength) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const wl = d.wavelength;
    if (wl.phase !== 'clue' || wl.psychicUid !== user.uid) throw new ApiError(403, 'Only the Psychic can redraw right now');
    if (wl.redrewThisTurn) throw new ApiError(409, 'Already redrew this round');
    const drawn = drawWavelengthCard(wl.config.category, wl.usedCardIds, (m) => randomInt(m));
    tx.update(ref, {
      'wavelength.currentCardId': drawn.card.id,
      'wavelength.usedCardIds': drawn.usedCardIds.slice(-120),
      'wavelength.redrewThisTurn': true,
    });
  });
}

export async function wlSubmitClue(user: RequestUser, id: string, rawClue: unknown) {
  const clue = cleanText(rawClue, WAVELENGTH_CLUE_MAX);
  if (clue.length < 1) throw new ApiError(400, 'Write a clue first');
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wavelength' || !d.wavelength) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const wl = d.wavelength;
    if (wl.phase !== 'clue' || wl.psychicUid !== user.uid) throw new ApiError(403, 'Only the Psychic can drop a clue');
    tx.update(ref, {
      'wavelength.clue': clue,
      'wavelength.phase': 'dial',
      'wavelength.guesses': {},
    });
  });
}

export async function wlSubmitGuess(user: RequestUser, id: string, rawValue: unknown) {
  const num = Number(rawValue);
  if (!Number.isFinite(num)) throw new ApiError(400, 'Dial a number between 0 and 100');
  const val = Math.max(0, Math.min(100, Math.round(num)));
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wavelength' || !d.wavelength) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const wl = d.wavelength;
    if (wl.phase !== 'dial') throw new ApiError(409, 'Dialing is closed');
    if (wl.psychicUid === user.uid) throw new ApiError(403, 'The Psychic watches this round!');
    const nextGuesses = { ...wl.guesses, [user.uid]: val };
    const guessers = d.players.filter((u) => u !== wl.psychicUid);
    if (guessers.length > 0 && guessers.every((u) => nextGuesses[u] !== undefined)) {
      tx.update(ref, resolveWavelengthReveal(d, wl, nextGuesses));
    } else {
      tx.update(ref, { 'wavelength.guesses': nextGuesses });
    }
  });
}

export async function wlRevealNow(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wavelength' || !d.wavelength) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can reveal early');
    if (d.wavelength.phase !== 'dial') return;
    tx.update(ref, resolveWavelengthReveal(d, d.wavelength, d.wavelength.guesses));
  });
}

export async function wlNextRound(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wavelength' || !d.wavelength) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const wl = d.wavelength;
    if (wl.phase !== 'reveal') return;
    if (d.createdBy !== user.uid && wl.psychicUid !== user.uid) {
      throw new ApiError(403, 'Only the host or Psychic can advance');
    }
    if (wl.round >= wl.config.totalRounds) {
      tx.update(ref, { 'wavelength.phase': 'podium' });
      return;
    }
    const pool = wl.psychicOrder.filter((u) => d.players.includes(u));
    const order = pool.length ? pool : d.players;
    const nextIdx = (wl.psychicIndex + 1) % order.length;
    const nextPsychic = order[nextIdx] ?? null;
    const drawn = drawWavelengthCard(wl.config.category, wl.usedCardIds, (m) => randomInt(m));
    tx.update(ref, {
      'wavelength.phase': 'clue',
      'wavelength.round': wl.round + 1,
      'wavelength.psychicIndex': nextIdx,
      'wavelength.psychicUid': nextPsychic,
      'wavelength.currentCardId': drawn.card.id,
      'wavelength.usedCardIds': drawn.usedCardIds.slice(-120),
      'wavelength.target': randomInt(10, 91),
      'wavelength.clue': '',
      'wavelength.redrewThisTurn': false,
      'wavelength.guesses': {},
    });
  });
}

export async function wlKick(user: RequestUser, id: string, targetUid: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wavelength' || !d.wavelength) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can free a seat');
    if (targetUid === user.uid) return;
    if (d.wavelength.phase !== 'lobby' && d.wavelength.phase !== 'podium') {
      throw new ApiError(409, 'Wait until the game ends');
    }
    const nextScores = { ...d.wavelength.scores };
    delete nextScores[targetUid];
    tx.update(ref, {
      players: d.players.filter((p) => p !== targetUid),
      activePlayers: (d.activePlayers ?? []).filter((p) => p !== targetUid),
      'wavelength.psychicOrder': d.wavelength.psychicOrder.filter((p) => p !== targetUid),
      'wavelength.scores': nextScores,
    });
  });
}

export async function wlClaimHost(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wavelength' || !d.wavelength) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    if (d.createdBy === user.uid) return;
    if ((d.activePlayers ?? []).includes(d.createdBy)) {
      throw new ApiError(409, 'The host is still in the room');
    }
    tx.update(ref, { createdBy: user.uid });
  });
}

export async function wlSkipPsychic(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'wavelength' || !d.wavelength) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can skip a stalled Psychic');
    const wl = d.wavelength;
    if (wl.phase !== 'clue') return;
    const pool = wl.psychicOrder.filter((u) => d.players.includes(u));
    const order = pool.length ? pool : d.players;
    const nextIdx = (wl.psychicIndex + 1) % order.length;
    const nextPsychic = order[nextIdx] ?? null;
    const drawn = drawWavelengthCard(wl.config.category, wl.usedCardIds, (m) => randomInt(m));
    tx.update(ref, {
      'wavelength.psychicIndex': nextIdx,
      'wavelength.psychicUid': nextPsychic,
      'wavelength.currentCardId': drawn.card.id,
      'wavelength.usedCardIds': drawn.usedCardIds.slice(-120),
      'wavelength.target': randomInt(10, 91),
      'wavelength.clue': '',
      'wavelength.redrewThisTurn': false,
      'wavelength.guesses': {},
    });
  });
}

export interface WavelengthLobbySummary {
  id: string;
  hostId: string;
  hostName: string;
  playersCount: number;
  maxPlayers: number;
  category: string;
  totalRounds: number;
  hasPasscode: boolean;
  phase: 'lobby' | 'podium';
  createdAt: string;
}

/** Open Dial In (Wavelength Spectrum) party rooms for /lobbies. Single-field equality filter so no composite index is required. */
export async function listOpenWavelengthLobbies(): Promise<WavelengthLobbySummary[]> {
  const snap = await adminDb.collection(PLAYS).where('game', '==', 'wavelength').limit(80).get();
  const cutoff = Date.now() - 3 * 60 * 60 * 1000;
  const now = Date.now();
  const out: WavelengthLobbySummary[] = [];

  for (const doc of snap.docs) {
    const d = doc.data() as PlayDoc;
    const wl = d.wavelength;
    if (!wl || d.status === 'done') continue;
    if (wl.phase !== 'lobby' && wl.phase !== 'podium') continue;
    if (!d.players?.length) continue;
    const createdMs = Date.parse(d.createdAt ?? '');
    if (Number.isFinite(createdMs) && createdMs < cutoff) continue;
    if (d.absentClosesAt && now >= d.absentClosesAt && (d.activePlayers?.length ?? 0) === 0) continue;

    out.push({
      id: doc.id,
      hostId: d.createdBy,
      hostName: d.names?.[d.createdBy] ?? 'Host',
      playersCount: d.players.length,
      maxPlayers: wl.config.maxPlayers,
      category: wl.config.category,
      totalRounds: wl.config.totalRounds,
      hasPasscode: Boolean(wl.passcodeHash),
      phase: wl.phase,
      createdAt: d.createdAt,
    });
  }

  out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return out;
}

/* ── Press Desk (5x5 Spymaster) ───────────────────────────────────────── */

function spyTeamOf(sp: SpyServerState, uid: string): SpyTeam | null {
  if (sp.teams.cobalt.includes(uid)) return 'cobalt';
  if (sp.teams.pink.includes(uid)) return 'pink';
  return null;
}

function advanceSpyTurnPatch(sp: SpyServerState, reasonLog?: ReturnType<typeof makeSpyLog>): Patch {
  const logs = reasonLog ? [...(sp.log ?? []), reasonLog].slice(-30) : (sp.log ?? []);
  if (sp.config.format === 'coop') {
    const nextTurns = Math.max(0, (sp.coopTurnsLeft ?? SPY_COOP_TURNS) - 1);
    if (nextTurns <= 0) {
      return {
        'spymaster.phase': 'over',
        'spymaster.coopTurnsLeft': 0,
        'spymaster.currentClue': null,
        'spymaster.guessesMade': 0,
        'spymaster.guessesRemaining': 0,
        'spymaster.marks': {},
        'spymaster.winner': null,
        'spymaster.endReason': 'out_of_turns',
        'spymaster.log': [...logs, makeSpyLog('cobalt', 'system', 'Out of turns — the Press Desk ran dry.')].slice(-30),
      };
    }
    return {
      'spymaster.phase': 'clue',
      'spymaster.activeTeam': 'cobalt',
      'spymaster.coopTurnsLeft': nextTurns,
      'spymaster.currentClue': null,
      'spymaster.guessesMade': 0,
      'spymaster.guessesRemaining': 0,
      'spymaster.marks': {},
      'spymaster.log': logs,
    };
  }
  const nextTeam: SpyTeam = sp.activeTeam === 'cobalt' ? 'pink' : 'cobalt';
  return {
    'spymaster.phase': 'clue',
    'spymaster.activeTeam': nextTeam,
    'spymaster.currentClue': null,
    'spymaster.guessesMade': 0,
    'spymaster.guessesRemaining': 0,
    'spymaster.marks': {},
    'spymaster.log': logs,
  };
}

export async function spyUpdateConfig(user: RequestUser, id: string, rawConfig: unknown, passcode?: string | null) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can change rules');
    const sp = d.spymaster;
    if (sp.phase !== 'lobby' && sp.phase !== 'over') {
      throw new ApiError(409, 'Finish this board before changing rules');
    }
    const cfg = cleanSpyConfig({
      ...sp.config,
      ...(rawConfig && typeof rawConfig === 'object' ? rawConfig : {}),
    });
    const patch: Patch = { 'spymaster.config': cfg };
    if (cfg.visibility === 'public') {
      patch['spymaster.passcodeHash'] = null;
    } else if (typeof passcode === 'string' && passcode.trim().length > 0) {
      patch['spymaster.passcodeHash'] = hashPasscode(passcode);
    } else if (!sp.passcodeHash) {
      cfg.visibility = 'public';
      patch['spymaster.config'] = cfg;
    }
    const seated = d.players;
    if (cfg.format === 'coop') {
      patch['spymaster.teams'] = { cobalt: seated, pink: [] };
      patch['spymaster.chiefs'] = {
        cobalt: sp.chiefs.cobalt && seated.includes(sp.chiefs.cobalt) ? sp.chiefs.cobalt : (seated[0] ?? null),
        pink: null,
      };
    } else if (sp.config.format === 'coop' || (sp.teams.pink.length === 0 && seated.length >= 2)) {
      const cobalt: string[] = [];
      const pink: string[] = [];
      seated.forEach((uid, i) => (i % 2 === 0 ? cobalt.push(uid) : pink.push(uid)));
      patch['spymaster.teams'] = { cobalt, pink };
      patch['spymaster.chiefs'] = {
        cobalt: sp.chiefs.cobalt && cobalt.includes(sp.chiefs.cobalt) ? sp.chiefs.cobalt : (cobalt[0] ?? null),
        pink: sp.chiefs.pink && pink.includes(sp.chiefs.pink) ? sp.chiefs.pink : (pink[0] ?? null),
      };
    }
    tx.update(ref, patch);
  });
}

export async function spySwitchTeam(user: RequestUser, id: string, rawTeam: unknown) {
  const team: SpyTeam | null = rawTeam === 'cobalt' || rawTeam === 'pink' ? rawTeam : null;
  if (!team) throw new ApiError(400, 'Choose Cobalt or Pink desk');
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const sp = d.spymaster;
    if (sp.phase !== 'lobby' && sp.phase !== 'over') throw new ApiError(409, 'Teams are locked mid-board');
    if (sp.config.format === 'coop') throw new ApiError(409, 'Everyone is on Cobalt desk in Co-op');
    const cobalt = sp.teams.cobalt.filter((u) => u !== user.uid);
    const pink = sp.teams.pink.filter((u) => u !== user.uid);
    if (team === 'cobalt') cobalt.push(user.uid);
    else pink.push(user.uid);
    const nextChiefs = {
      cobalt: sp.chiefs.cobalt === user.uid ? null : sp.chiefs.cobalt,
      pink: sp.chiefs.pink === user.uid ? null : sp.chiefs.pink,
    };
    tx.update(ref, {
      'spymaster.teams': { cobalt, pink },
      'spymaster.chiefs': nextChiefs,
    });
  });
}

export async function spySetRole(user: RequestUser, id: string, rawRole: unknown) {
  const role = rawRole === 'chief' ? 'chief' : rawRole === 'reporter' ? 'reporter' : null;
  if (!role) throw new ApiError(400, 'Invalid role');
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const sp = d.spymaster;
    if (sp.phase !== 'lobby' && sp.phase !== 'over') throw new ApiError(409, 'Roles are locked mid-board');
    const team = spyTeamOf(sp, user.uid);
    if (!team) throw new ApiError(409, 'Join a desk first');
    const nextChiefs = { ...sp.chiefs };
    if (role === 'chief') nextChiefs[team] = user.uid;
    else if (nextChiefs[team] === user.uid) nextChiefs[team] = null;
    tx.update(ref, { 'spymaster.chiefs': nextChiefs });
  });
}

export async function spyStart(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can deal a board');
    const sp = d.spymaster;
    if (sp.phase !== 'lobby' && sp.phase !== 'over') throw new ApiError(409, 'A board is already live');
    const format: SpyFormat = sp.config.format;
    const cobalt = sp.teams.cobalt.filter((u) => d.players.includes(u));
    const pink = format === 'coop' ? [] : sp.teams.pink.filter((u) => d.players.includes(u));
    if (format === 'coop') {
      const merged = d.players;
      if (merged.length < SPY_MIN_PLAYERS_COOP) {
        throw new ApiError(409, `Need at least ${SPY_MIN_PLAYERS_COOP} players for Co-op`);
      }
      const chiefC = sp.chiefs.cobalt && merged.includes(sp.chiefs.cobalt) ? sp.chiefs.cobalt : merged[0];
      const dealt = dealSpyBoard('coop', sp.config.category, sp.usedWords ?? [], (m) => randomInt(m));
      tx.update(ref, {
        status: 'live',
        'spymaster.phase': 'clue',
        'spymaster.gameNum': (sp.gameNum ?? 0) + 1,
        'spymaster.teams': { cobalt: merged, pink: [] },
        'spymaster.chiefs': { cobalt: chiefC, pink: null },
        'spymaster.cards': dealt.cards,
        'spymaster.usedWords': dealt.usedWords.slice(-400),
        'spymaster.startingTeam': 'cobalt',
        'spymaster.activeTeam': 'cobalt',
        'spymaster.currentClue': null,
        'spymaster.guessesMade': 0,
        'spymaster.guessesRemaining': 0,
        'spymaster.remaining': dealt.remaining,
        'spymaster.coopTurnsLeft': SPY_COOP_TURNS,
        'spymaster.marks': {},
        'spymaster.winner': null,
        'spymaster.endReason': null,
        'spymaster.log': [makeSpyLog('cobalt', 'system', `Co-op board dealt — clear 9 leads in ${SPY_COOP_TURNS} turns.`)],
      });
      return;
    }
    if (d.players.length < SPY_MIN_PLAYERS_TEAMS || cobalt.length < 2 || pink.length < 2) {
      throw new ApiError(409, 'Need at least 2 players on both Cobalt and Pink desks');
    }
    const chiefC = sp.chiefs.cobalt && cobalt.includes(sp.chiefs.cobalt) ? sp.chiefs.cobalt : cobalt[0];
    const chiefP = sp.chiefs.pink && pink.includes(sp.chiefs.pink) ? sp.chiefs.pink : pink[0];
    const dealt = dealSpyBoard('teams', sp.config.category, sp.usedWords ?? [], (m) => randomInt(m));
    tx.update(ref, {
      status: 'live',
      'spymaster.phase': 'clue',
      'spymaster.gameNum': (sp.gameNum ?? 0) + 1,
      'spymaster.teams': { cobalt, pink },
      'spymaster.chiefs': { cobalt: chiefC, pink: chiefP },
      'spymaster.cards': dealt.cards,
      'spymaster.usedWords': dealt.usedWords.slice(-400),
      'spymaster.startingTeam': dealt.startingTeam,
      'spymaster.activeTeam': dealt.startingTeam,
      'spymaster.currentClue': null,
      'spymaster.guessesMade': 0,
      'spymaster.guessesRemaining': 0,
      'spymaster.remaining': dealt.remaining,
      'spymaster.coopTurnsLeft': SPY_COOP_TURNS,
      'spymaster.marks': {},
      'spymaster.winner': null,
      'spymaster.endReason': null,
      'spymaster.log': [
        makeSpyLog(dealt.startingTeam, 'system', `${dealt.startingTeam === 'cobalt' ? 'Cobalt' : 'Pink'} Desk opens with 9 leads!`),
      ],
    });
  });
}

export async function spySubmitClue(user: RequestUser, id: string, rawWord: unknown, rawCount: unknown) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const sp = d.spymaster;
    if (sp.phase !== 'clue') throw new ApiError(409, 'Not accepting a clue right now');
    if (sp.chiefs[sp.activeTeam] !== user.uid) {
      throw new ApiError(403, 'Only the active Desk Chief can give a clue');
    }
    const unrevealed = sp.cards.filter((c) => !c.revealed).map((c) => c.word);
    const check = validateSpyClue(rawWord, rawCount, unrevealed);
    if (!check.ok) throw new ApiError(400, check.reason);
    const countLabel = check.count === -1 ? '∞' : String(check.count);
    const maxGuesses = check.count <= 0 ? 99 : check.count + 1;
    tx.update(ref, {
      'spymaster.phase': 'guess',
      'spymaster.currentClue': {
        word: check.word,
        count: check.count,
        team: sp.activeTeam,
        byUid: user.uid,
        at: Date.now(),
      },
      'spymaster.guessesMade': 0,
      'spymaster.guessesRemaining': maxGuesses,
      'spymaster.marks': {},
      'spymaster.log': [
        ...(sp.log ?? []),
        makeSpyLog(sp.activeTeam, 'clue', `${check.word} · ${countLabel}`),
      ].slice(-30),
    });
  });
}

export async function spyToggleMark(user: RequestUser, id: string, rawIndex: unknown) {
  const idx = Math.round(Number(rawIndex));
  if (!Number.isFinite(idx) || idx < 0 || idx >= 25) return;
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const sp = d.spymaster;
    if (sp.phase !== 'guess') return;
    if (spyTeamOf(sp, user.uid) !== sp.activeTeam || sp.chiefs[sp.activeTeam] === user.uid) return;
    if (sp.cards[idx]?.revealed) return;
    const prev = Array.isArray(sp.marks?.[user.uid]) ? sp.marks[user.uid] : [];
    const next = prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx].slice(-5);
    tx.update(ref, { [`spymaster.marks.${user.uid}`]: next });
  });
}

export async function spyGuessCard(user: RequestUser, id: string, rawIndex: unknown) {
  const idx = Math.round(Number(rawIndex));
  if (!Number.isFinite(idx) || idx < 0 || idx >= 25) throw new ApiError(400, 'Invalid card');
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const sp = d.spymaster;
    if (sp.phase !== 'guess') throw new ApiError(409, 'Wait for the Chief’s clue');
    const team = spyTeamOf(sp, user.uid);
    if (team !== sp.activeTeam) throw new ApiError(403, 'It is the other desk’s turn');
    if (sp.chiefs[sp.activeTeam] === user.uid) throw new ApiError(403, 'Chiefs can’t tap leads — let your Reporters pick');
    const card = sp.cards[idx];
    if (!card || card.revealed) throw new ApiError(409, 'That lead is already revealed');

    const cards = sp.cards.map((c, i) => (i === idx ? { ...c, revealed: true, revealedBy: sp.activeTeam } : c));
    const remaining = {
      cobalt: cards.filter((c) => c.role === 'cobalt' && !c.revealed).length,
      pink: cards.filter((c) => c.role === 'pink' && !c.revealed).length,
    };
    const otherTeam: SpyTeam = sp.activeTeam === 'cobalt' ? 'pink' : 'cobalt';
    const guessLog = makeSpyLog(sp.activeTeam, 'guess', card.word, card.role);

    if (card.role === 'retraction') {
      tx.update(ref, {
        'spymaster.cards': cards,
        'spymaster.remaining': remaining,
        'spymaster.phase': 'over',
        'spymaster.marks': {},
        'spymaster.currentClue': null,
        'spymaster.winner': sp.config.format === 'coop' ? null : otherTeam,
        'spymaster.endReason': 'retraction',
        'spymaster.log': [...(sp.log ?? []), guessLog, makeSpyLog(sp.activeTeam, 'system', `RETRACTION hit on ${card.word}!`, 'retraction')].slice(-30),
      });
      return;
    }

    if (card.role === sp.activeTeam) {
      if (remaining[sp.activeTeam] === 0) {
        tx.update(ref, {
          'spymaster.cards': cards,
          'spymaster.remaining': remaining,
          'spymaster.phase': 'over',
          'spymaster.marks': {},
          'spymaster.currentClue': null,
          'spymaster.winner': sp.config.format === 'coop' ? 'coop' : sp.activeTeam,
          'spymaster.endReason': 'cleared',
          'spymaster.log': [...(sp.log ?? []), guessLog].slice(-30),
        });
        return;
      }
      const nextMade = sp.guessesMade + 1;
      const nextRem = sp.guessesRemaining - 1;
      if (nextRem <= 0) {
        tx.update(ref, {
          'spymaster.cards': cards,
          'spymaster.remaining': remaining,
          ...advanceSpyTurnPatch(sp, guessLog),
        });
      } else {
        tx.update(ref, {
          'spymaster.cards': cards,
          'spymaster.remaining': remaining,
          'spymaster.guessesMade': nextMade,
          'spymaster.guessesRemaining': nextRem,
          'spymaster.marks': {},
          'spymaster.log': [...(sp.log ?? []), guessLog].slice(-30),
        });
      }
      return;
    }

    if (card.role === otherTeam && remaining[otherTeam] === 0) {
      tx.update(ref, {
        'spymaster.cards': cards,
        'spymaster.remaining': remaining,
        'spymaster.phase': 'over',
        'spymaster.marks': {},
        'spymaster.currentClue': null,
        'spymaster.winner': otherTeam,
        'spymaster.endReason': 'opponent_cleared',
        'spymaster.log': [...(sp.log ?? []), guessLog].slice(-30),
      });
      return;
    }

    tx.update(ref, {
      'spymaster.cards': cards,
      'spymaster.remaining': remaining,
      ...advanceSpyTurnPatch(sp, guessLog),
    });
  });
}

export async function spyEndTurn(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    const sp = d.spymaster;
    if (sp.phase !== 'guess') return;
    if (spyTeamOf(sp, user.uid) !== sp.activeTeam || sp.chiefs[sp.activeTeam] === user.uid) {
      throw new ApiError(403, 'Only active Reporters can end the turn');
    }
    if (sp.guessesMade < 1 && sp.currentClue?.count !== 0) {
      throw new ApiError(409, 'Make at least one guess first');
    }
    tx.update(ref, advanceSpyTurnPatch(sp, makeSpyLog(sp.activeTeam, 'pass', `${sp.activeTeam === 'cobalt' ? 'Cobalt' : 'Pink'} passed.`)));
  });
}

export async function spySkipTurn(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can skip a stalled turn');
    const sp = d.spymaster;
    if (sp.phase !== 'clue' && sp.phase !== 'guess') return;
    tx.update(ref, advanceSpyTurnPatch(sp, makeSpyLog(sp.activeTeam, 'system', 'Host skipped stalled turn.')));
  });
}

export async function spyKick(user: RequestUser, id: string, targetUid: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can free a seat');
    if (targetUid === user.uid) return;
    const sp = d.spymaster;
    if (sp.phase !== 'lobby' && sp.phase !== 'over') throw new ApiError(409, 'Wait until the board ends');
    tx.update(ref, {
      players: d.players.filter((p) => p !== targetUid),
      activePlayers: (d.activePlayers ?? []).filter((p) => p !== targetUid),
      'spymaster.teams': {
        cobalt: sp.teams.cobalt.filter((p) => p !== targetUid),
        pink: sp.teams.pink.filter((p) => p !== targetUid),
      },
      'spymaster.chiefs': {
        cobalt: sp.chiefs.cobalt === targetUid ? null : sp.chiefs.cobalt,
        pink: sp.chiefs.pink === targetUid ? null : sp.chiefs.pink,
      },
    });
  });
}

export async function spyClaimHost(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'spymaster' || !d.spymaster) throw new ApiError(404, 'Room not found');
    mustPlay(d, user.uid);
    if (d.createdBy === user.uid) return;
    if ((d.activePlayers ?? []).includes(d.createdBy)) {
      throw new ApiError(409, 'The host is still in the room');
    }
    tx.update(ref, { createdBy: user.uid });
  });
}

export interface SpyLobbySummary {
  id: string;
  hostId: string;
  hostName: string;
  playersCount: number;
  maxPlayers: number;
  format: SpyFormat;
  category: string;
  hasPasscode: boolean;
  phase: 'lobby' | 'over';
  createdAt: string;
}

/** Open Press Desk (5x5 Spymaster) party rooms for /lobbies. Single-field equality filter so no composite index is required. */
export async function listOpenSpymasterLobbies(): Promise<SpyLobbySummary[]> {
  const snap = await adminDb.collection(PLAYS).where('game', '==', 'spymaster').limit(80).get();
  const cutoff = Date.now() - 3 * 60 * 60 * 1000;
  const now = Date.now();
  const out: SpyLobbySummary[] = [];

  for (const doc of snap.docs) {
    const d = doc.data() as PlayDoc;
    const sp = d.spymaster;
    if (!sp || d.status === 'done') continue;
    if (sp.phase !== 'lobby' && sp.phase !== 'over') continue;
    if (!d.players?.length) continue;
    const createdMs = Date.parse(d.createdAt ?? '');
    if (Number.isFinite(createdMs) && createdMs < cutoff) continue;
    if (d.absentClosesAt && now >= d.absentClosesAt && (d.activePlayers?.length ?? 0) === 0) continue;

    out.push({
      id: doc.id,
      hostId: d.createdBy,
      hostName: d.names?.[d.createdBy] ?? 'Host',
      playersCount: d.players.length,
      maxPlayers: sp.config.maxPlayers,
      format: sp.config.format,
      category: sp.config.category,
      hasPasscode: Boolean(sp.passcodeHash),
      phase: sp.phase,
      createdAt: d.createdAt,
    });
  }

  out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return out;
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
    if (!Number.isFinite(t) || t < -1 || t > SPEED_TRIES) throw new ApiError(400, 'Bad move');
    const word = speedWord(d.seed, d.speed.letters, index);
    if (t > 0 && String(guess ?? '').toLowerCase().trim() !== word) throw new ApiError(400, 'That’s not the word', { code: 'not_word' });
    const opts = { noBonus: d.speed.noBonus, letters: d.speed.letters };
    if (Date.now() > speedDeadline(started, d.speed.min, log, opts) + GRACE_MS) {
      tx.update(ref, { [`finishedAt.${user.uid}`]: speedDeadline(started, d.speed.min, log, opts) });
      over = true;
      return { ok: false as const, reason: 'time', log };
    }
    const next = [...log, t];
    const patch: Patch = { [`speed.log.${user.uid}`]: next };
    if (t > 0) patch[`words.${user.uid}`] = [...(d.words[user.uid] ?? []), word];
    const nextEnd = speedDeadline(started, d.speed.min, next, opts);
    if (t === -1 && Date.now() > nextEnd) {
      patch[`finishedAt.${user.uid}`] = nextEnd;
      over = true;
    }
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
  let notifyTo: string | null = null;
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
    const responder = d.duel ? d.duel.chooser : d.players.find((p) => p !== user.uid) ?? null;
    if (responder && !(d.activePlayers ?? []).includes(responder)) notifyTo = responder;
  });
  if (notifyTo) {
    await enqueueNotification({
      userId: notifyTo,
      type: 'turn-ready',
      payload: {
        from: user.uid,
        fromDisplayName: nameOf(user),
        playId: id,
        game: 'asks',
        summary: guess ? `${nameOf(user)} made a guess in Anything!` : `${nameOf(user)} asked a question in Anything.`,
      },
    }).catch(() => undefined);
  }
}

/** Open round: answer the other player's question number `index`. */
export async function answerOpen(user: RequestUser, id: string, index: number, raw: unknown, rawNote: unknown) {
  const ref = adminDb.collection(PLAYS).doc(id);
  let done = false;
  let notifyAsker: string | null = null;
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
    if (!done && !(d.activePlayers ?? []).includes(asker)) notifyAsker = asker;
  });
  if (notifyAsker) {
    await enqueueNotification({
      userId: notifyAsker,
      type: 'turn-ready',
      payload: {
        from: user.uid,
        fromDisplayName: nameOf(user),
        playId: id,
        game: 'asks',
        summary: `${nameOf(user)} answered your question in Anything!`,
      },
    }).catch(() => undefined);
  }
  if (done) await maybeFinalize(id);
}

export async function finishPlay(user: RequestUser, id: string, opts?: { noContest?: boolean }) {
  const { ref, d } = await load(id);
  mustPlay(d, user.uid);
  if (d.duel && d.players.length === 2) {
    const other = d.players.find((p) => p !== user.uid);
    const otherAway = Boolean(other && !(d.activePlayers ?? []).includes(other));
    // Either side walking away ends the round for both; if the opponent vanished, allow a no-contest draw.
    const patch: Patch = {};
    for (const p of d.players) if (!d.finishedAt[p]) patch[`finishedAt.${p}`] = Date.now();
    patch['duel.quitter'] = opts?.noContest && otherAway ? null : user.uid;
    await ref.update(patch);
  } else if (!d.finishedAt[user.uid]) await ref.update({ [`finishedAt.${user.uid}`]: Date.now() });
  await maybeFinalize(id);
}

/* ── Crossword ────────────────────────────────────────────────────────── */

export async function submitCrosswordWord(user: RequestUser, id: string, entryId: string, rawWord: string) {
  const word = String(rawWord ?? '').toLowerCase().trim();
  const ref = adminDb.collection(PLAYS).doc(id);
  let allDone = false;
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    mustPlay(d, user.uid);
    if (d.game !== 'crossword') throw new ApiError(400, 'Wrong game');
    if (d.finishedAt[user.uid] || d.status === 'done') return;

    const board = makeCrosswordBoard(d.seed);
    const entry = board.entries.find((e) => e.id === entryId);
    if (!entry || entry.word !== word) throw new ApiError(400, 'Not the right word', { code: 'not_word' });

    const prevSolved = d.cwSolved?.[user.uid] ?? [];
    if (prevSolved.includes(entryId)) return;
    const nextSolved = [...prevSolved, entryId];
    const prevWords = d.words[user.uid] ?? [];
    const nextWords = prevWords.includes(entry.word) ? prevWords : [...prevWords, entry.word];
    const now = Date.now();
    const patch: Patch = {
      [`cwSolved.${user.uid}`]: nextSolved,
      [`words.${user.uid}`]: nextWords,
    };
    if (!d.startedAt[user.uid]) patch[`startedAt.${user.uid}`] = now;

    // Check if the entire grid is now solved (individually, or together in co-op).
    const solvedUnion = new Set<string>(nextSolved);
    if (d.style === 'coop') {
      for (const [p, list] of Object.entries(d.cwSolved ?? {})) {
        if (p !== user.uid) for (const x of list) solvedUnion.add(x);
      }
    }
    if (solvedUnion.size >= board.entries.length) {
      allDone = true;
      const finishers = d.style === 'coop' ? d.players : [user.uid];
      for (const p of finishers) {
        if (!d.finishedAt[p]) patch[`finishedAt.${p}`] = now;
      }
    }
    tx.update(ref, patch);
  });
  if (allDone) await maybeFinalize(id);
  return { ok: true as const, done: allDone };
}

export async function revealCrosswordHint(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d) throw new ApiError(404, 'This game no longer exists');
    mustPlay(d, user.uid);
    if (d.game !== 'crossword') throw new ApiError(400, 'Wrong game');
    if (d.finishedAt[user.uid] || d.status === 'done') return;
    const prev = d.cwReveals?.[user.uid] ?? 0;
    const patch: Patch = { [`cwReveals.${user.uid}`]: prev + 1 };
    if (!d.startedAt[user.uid]) patch[`startedAt.${user.uid}`] = Date.now();
    tx.update(ref, patch);
  });
  return { ok: true as const };
}

export const CROSSWORD_CHAT_MAX = 240;

export async function crosswordChat(user: RequestUser, id: string, rawText: unknown, rawKind?: unknown) {
  const text = cleanText(rawText, CROSSWORD_CHAT_MAX);
  if (!text) return { ok: true as const };
  const kind: 'text' | 'quip' = rawKind === 'quip' ? 'quip' : 'text';
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'crossword') throw new ApiError(404, 'Game not found');
    mustPlay(d, user.uid);
    const msg: CrosswordChatMsg = {
      id: `${Date.now().toString(36)}-${randomInt(1000, 9999)}`,
      uid: user.uid,
      text,
      at: Date.now(),
      kind,
    };
    const nextChat = [...(d.cwChat ?? []), msg].slice(-80);
    tx.update(ref, { cwChat: nextChat });
  });
  return { ok: true as const };
}

/* ── Imposter party table ─────────────────────────────────────────────── */

function cryptoShuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function resolveImposterTally(d: PlayDoc, imp: ImposterServerState, votes: Record<string, string>): Patch {
  const { tally, votedOutId, tie } = tallyImposterVotes(votes);
  const patch: Patch = { 'imposter.votes': votes };

  // If an imposter was clearly voted out, give them one desperate shot to steal!
  if (votedOutId && imp.imposterIds.includes(votedOutId)) {
    patch['imposter.phase'] = 'last_guess';
    patch['imposter.caughtImposterId'] = votedOutId;
    return patch;
  }

  // Otherwise imposters survive the vote!
  const pointsAwarded: Record<string, number> = {};
  const nextScores: Record<string, number> = { ...imp.scores };
  for (const p of d.players) {
    let pts = 0;
    if (imp.imposterIds.includes(p)) {
      pts = 250;
    } else if (votes[p] && imp.imposterIds.includes(votes[p])) {
      // Sharp crewmate who still spotted the imposter even though the table missed.
      pts = 100;
    }
    pointsAwarded[p] = pts;
    nextScores[p] = (nextScores[p] ?? 0) + pts;
  }
  const outcome: ImposterRoundOutcome = {
    winner: 'imposter',
    reason: tie ? 'tie' : 'survived',
    votedOutId,
    tally,
    lastGuess: null,
    pointsAwarded,
  };
  patch['imposter.phase'] = 'reveal';
  patch['imposter.scores'] = nextScores;
  patch['imposter.outcome'] = outcome;
  patch['imposter.caughtImposterId'] = null;
  return patch;
}

export async function imposterUpdateConfig(user: RequestUser, id: string, rawConfig: unknown, passcode?: string | null) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can change table rules');
    if (d.imposter.phase !== 'lobby' && d.imposter.phase !== 'reveal') {
      throw new ApiError(409, 'Finish this round before changing rules');
    }
    const cfg = cleanImposterConfig({ ...d.imposter.config, ...(rawConfig && typeof rawConfig === 'object' ? rawConfig : {}) });
    const patch: Patch = { 'imposter.config': cfg };
    if (cfg.visibility === 'public') {
      patch['imposter.passcodeHash'] = null;
    } else if (typeof passcode === 'string' && passcode.trim().length > 0) {
      patch['imposter.passcodeHash'] = hashPasscode(passcode);
    } else if (!d.imposter.passcodeHash) {
      cfg.visibility = 'public';
      patch['imposter.config'] = cfg;
    }
    tx.update(ref, patch);
  });
}

export async function imposterStart(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can deal the cards');
    if (d.imposter.phase !== 'lobby' && d.imposter.phase !== 'reveal') {
      throw new ApiError(409, 'A round is already running');
    }
    if (d.players.length < IMPOSTER_MIN_PLAYERS) {
      throw new ApiError(409, `Need at least ${IMPOSTER_MIN_PLAYERS} players to deal`);
    }

    const cfg = d.imposter.config;
    const categoryPool =
      cfg.category === 'All mixed'
        ? IMPOSTER_DECK
        : IMPOSTER_DECK.filter((w) => w.category === cfg.category);
    const used = new Set(d.imposter.usedWords ?? []);
    let fresh = categoryPool.filter((w) => !used.has(w.word));
    let nextUsed = [...(d.imposter.usedWords ?? [])];
    if (fresh.length === 0) {
      fresh = categoryPool.length ? categoryPool : IMPOSTER_DECK;
      nextUsed = [];
    }
    const chosen = fresh[randomInt(fresh.length)];
    nextUsed.push(chosen.word);

    const impCount = d.players.length >= 6 ? Math.min(2, cfg.imposterCount) : 1;
    const imposterIds = cryptoShuffle(d.players).slice(0, impCount);
    const turnOrder = cryptoShuffle(d.players);
    const scores = { ...d.imposter.scores };
    for (const p of d.players) if (scores[p] === undefined) scores[p] = 0;

    tx.update(ref, {
      status: 'live',
      'imposter.phase': 'briefing',
      'imposter.round': (d.imposter.round ?? 0) + 1,
      'imposter.usedWords': nextUsed,
      'imposter.secretWord': chosen.word,
      'imposter.secretCategory': chosen.category,
      'imposter.imposterIds': imposterIds,
      'imposter.readyIds': [],
      'imposter.turnOrder': turnOrder,
      'imposter.turnIndex': 0,
      'imposter.clues': [],
      'imposter.votes': {},
      'imposter.caughtImposterId': null,
      'imposter.outcome': null,
      'imposter.scores': scores,
    });
  });
}

export async function imposterReady(user: RequestUser, id: string, forceStart = false) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    if (d.imposter.phase !== 'briefing') return;
    const ready = Array.from(new Set([...d.imposter.readyIds, user.uid]));
    const patch: Patch = { 'imposter.readyIds': ready };
    const allReady = d.players.every((p) => ready.includes(p));
    if (allReady || (forceStart && d.createdBy === user.uid)) {
      patch['imposter.phase'] = 'clues';
    }
    tx.update(ref, patch);
  });
}

export async function imposterClue(user: RequestUser, id: string, rawText: unknown) {
  const text = cleanText(rawText, IMPOSTER_CLUE_MAX);
  if (text.length < 1 || !/[\p{L}\p{N}]/u.test(text)) {
    throw new ApiError(400, 'Write a clue first');
  }
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const imp = d.imposter;
    if (imp.phase !== 'clues') throw new ApiError(409, 'Not clue time right now');
    const order = imp.turnOrder.filter((p) => d.players.includes(p));
    if (!order.length) throw new ApiError(409, 'No active players');
    const speaker = order[imp.turnIndex % order.length];
    if (speaker !== user.uid) throw new ApiError(403, 'Wait for your turn');

    const isImposter = imp.imposterIds.includes(user.uid);
    if (!isImposter && imp.secretWord && clueLeaksSecret(text, imp.secretWord)) {
      throw new ApiError(400, 'Careful — your clue contains the secret word!');
    }

    const lap = Math.floor(imp.turnIndex / order.length) + 1;
    const nextClues = [...imp.clues, { uid: user.uid, round: lap, text, at: Date.now() }];
    const nextIdx = imp.turnIndex + 1;
    const patch: Patch = {
      'imposter.clues': nextClues,
      'imposter.turnIndex': nextIdx,
    };
    if (nextIdx >= order.length * imp.config.clueRounds) {
      patch['imposter.phase'] = 'vote';
    }
    tx.update(ref, patch);
  });
}

export async function imposterSkipTurn(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const imp = d.imposter;
    if (imp.phase !== 'clues') return;
    const order = imp.turnOrder.filter((p) => d.players.includes(p));
    if (!order.length) return;
    const speaker = order[imp.turnIndex % order.length];
    if (user.uid !== speaker && user.uid !== d.createdBy) {
      throw new ApiError(403, 'Only the host or speaker can skip this turn');
    }
    const lap = Math.floor(imp.turnIndex / order.length) + 1;
    const nextClues = [...imp.clues, { uid: speaker, round: lap, text: 'passed', skipped: true, at: Date.now() }];
    const nextIdx = imp.turnIndex + 1;
    const patch: Patch = {
      'imposter.clues': nextClues,
      'imposter.turnIndex': nextIdx,
    };
    if (nextIdx >= order.length * imp.config.clueRounds) {
      patch['imposter.phase'] = 'vote';
    }
    tx.update(ref, patch);
  });
}

export async function imposterVote(user: RequestUser, id: string, rawTarget: unknown) {
  const target = String(rawTarget ?? '').trim();
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const imp = d.imposter;
    if (imp.phase !== 'vote') throw new ApiError(409, 'Voting is closed');
    if (target !== 'skip' && (!d.players.includes(target) || target === user.uid)) {
      throw new ApiError(400, 'Pick someone else at the table, or skip');
    }
    const votes = { ...imp.votes, [user.uid]: target };
    const everyoneVoted = d.players.every((p) => Boolean(votes[p]));
    if (everyoneVoted) {
      tx.update(ref, resolveImposterTally(d, imp, votes));
    } else {
      tx.update(ref, { 'imposter.votes': votes });
    }
  });
}

export async function imposterTallyNow(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can close the ballot early');
    if (d.imposter.phase !== 'vote') return;
    tx.update(ref, resolveImposterTally(d, d.imposter, d.imposter.votes));
  });
}

export async function imposterLastGuess(user: RequestUser, id: string, rawGuess: unknown, giveUp = false) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const imp = d.imposter;
    if (imp.phase !== 'last_guess') throw new ApiError(409, 'Not accepting a last guess right now');
    const isCaught = user.uid === imp.caughtImposterId;
    if (!isCaught && !(giveUp && user.uid === d.createdBy)) {
      throw new ApiError(403, 'Only the unmasked imposter gets the last guess');
    }

    const guess = giveUp ? '' : cleanText(rawGuess, 40);
    if (!giveUp && guess.length < 1) throw new ApiError(400, 'Type your guess first');
    const correct = !giveUp && Boolean(imp.secretWord && matchesSecretWord(guess, imp.secretWord));
    const { tally, votedOutId } = tallyImposterVotes(imp.votes);

    const pointsAwarded: Record<string, number> = {};
    const nextScores: Record<string, number> = { ...imp.scores };
    for (const p of d.players) {
      let pts = 0;
      if (correct) {
        if (imp.imposterIds.includes(p)) pts = 200;
        else if (imp.votes[p] && imp.imposterIds.includes(imp.votes[p])) pts = 50;
      } else {
        if (!imp.imposterIds.includes(p)) {
          pts = 100 + (imp.votes[p] && imp.imposterIds.includes(imp.votes[p]) ? 100 : 0);
        }
      }
      pointsAwarded[p] = pts;
      nextScores[p] = (nextScores[p] ?? 0) + pts;
    }

    const outcome: ImposterRoundOutcome = {
      winner: correct ? 'imposter' : 'crew',
      reason: correct ? 'stolen' : 'caught',
      votedOutId,
      tally,
      lastGuess: imp.caughtImposterId ? { uid: imp.caughtImposterId, guess: giveUp ? '(gave up)' : guess, correct } : null,
      pointsAwarded,
    };

    tx.update(ref, {
      'imposter.phase': 'reveal',
      'imposter.scores': nextScores,
      'imposter.outcome': outcome,
    });
  });
}

export async function imposterChat(user: RequestUser, id: string, rawText: unknown) {
  const text = cleanText(rawText, IMPOSTER_CHAT_MAX);
  if (!text) return;
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const imp = d.imposter;
    const liveRound = imp.phase === 'briefing' || imp.phase === 'clues' || imp.phase === 'vote' || imp.phase === 'last_guess';
    const isImposter = imp.imposterIds.includes(user.uid);
    if (liveRound && !isImposter && imp.secretWord && clueLeaksSecret(text, imp.secretWord)) {
      throw new ApiError(400, 'Whoa — don’t type the secret word in chat!');
    }
    const msg = { id: `${Date.now().toString(36)}-${randomInt(1000, 9999)}`, uid: user.uid, text, at: Date.now() };
    const nextChat = [...(imp.chat ?? []), msg].slice(-60);
    tx.update(ref, { 'imposter.chat': nextChat });
  });
}

export async function imposterKick(user: RequestUser, id: string, targetUid: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can free a seat');
    if (targetUid === user.uid) return;
    if (d.imposter.phase !== 'lobby' && d.imposter.phase !== 'reveal') {
      throw new ApiError(409, 'Wait until the round ends');
    }
    tx.update(ref, {
      players: d.players.filter((p) => p !== targetUid),
      activePlayers: (d.activePlayers ?? []).filter((p) => p !== targetUid),
    });
  });
}

export async function imposterClaimHost(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    if (d.createdBy === user.uid) return;
    if ((d.activePlayers ?? []).includes(d.createdBy)) {
      throw new ApiError(409, 'The host is still at the table');
    }
    const msg = {
      id: `${Date.now().toString(36)}-${randomInt(1000, 9999)}`,
      uid: 'system',
      text: `${nameOf(user)} took over as host.`,
      at: Date.now(),
    };
    tx.update(ref, {
      createdBy: user.uid,
      'imposter.chat': [...(d.imposter.chat ?? []), msg].slice(-60),
    });
  });
}

export async function imposterResetScores(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'imposter' || !d.imposter) throw new ApiError(404, 'Table not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can reset scores');
    const nextScores: Record<string, number> = {};
    for (const p of d.players) nextScores[p] = 0;
    tx.update(ref, { 'imposter.scores': nextScores });
  });
}

export interface ImposterLobbySummary {
  id: string;
  hostId: string;
  hostName: string;
  playersCount: number;
  activeCount: number;
  maxPlayers: number;
  category: string;
  clueRounds: number;
  imposterCount: number;
  imposterHint: boolean;
  hasPasscode: boolean;
  phase: 'lobby' | 'reveal';
  round: number;
  createdAt: string;
}

/** Open Imposter tables for /lobbies. Single-field equality filter so no composite index is required. */
export async function listOpenImposterLobbies(): Promise<ImposterLobbySummary[]> {
  const snap = await adminDb.collection(PLAYS).where('game', '==', 'imposter').limit(80).get();
  const cutoff = Date.now() - 3 * 60 * 60 * 1000;
  const now = Date.now();
  const out: ImposterLobbySummary[] = [];

  for (const doc of snap.docs) {
    const d = doc.data() as PlayDoc;
    const imp = d.imposter;
    if (!imp || d.status === 'done') continue;
    if (imp.phase !== 'lobby' && imp.phase !== 'reveal') continue;
    if (!d.players?.length) continue;
    const createdMs = Date.parse(d.createdAt ?? '');
    if (Number.isFinite(createdMs) && createdMs < cutoff) continue;
    if (d.absentClosesAt && now >= d.absentClosesAt && (d.activePlayers?.length ?? 0) === 0) continue;

    out.push({
      id: doc.id,
      hostId: d.createdBy,
      hostName: d.names?.[d.createdBy] ?? 'Host',
      playersCount: d.players.length,
      activeCount: (d.activePlayers ?? []).length,
      maxPlayers: imp.config.maxPlayers,
      category: imp.config.category,
      clueRounds: imp.config.clueRounds,
      imposterCount: imp.config.imposterCount,
      imposterHint: imp.config.imposterHint,
      hasPasscode: Boolean(imp.passcodeHash),
      phase: imp.phase,
      round: imp.round ?? 0,
      createdAt: d.createdAt,
    });
  }

  out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return out;
}

/* ── Redacted (Taboo) party & online table actions ────────────────────── */

function makeStreamMsg(uid: string, kind: TabooStreamEntry['kind'], text: string): TabooStreamEntry {
  return {
    id: `${Date.now().toString(36)}-${randomInt(1000, 9999)}`,
    uid,
    kind,
    text,
    at: Date.now(),
  };
}

function tabooTeamOf(tb: TabooServerState, uid: string): TabooTeamId | null {
  if (tb.teams.cobalt.includes(uid)) return 'cobalt';
  if (tb.teams.pink.includes(uid)) return 'pink';
  return null;
}

async function sweepTabooTurn(id: string, d: PlayDoc): Promise<boolean> {
  if (d.game !== 'taboo' || !d.taboo) return false;
  if (d.taboo.phase !== 'live' || !d.taboo.turnEndsAt) return false;
  if (Date.now() < d.taboo.turnEndsAt + 1500) return false;
  const ref = adminDb.collection(PLAYS).doc(id);
  return adminDb.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!cur?.taboo || cur.taboo.phase !== 'live' || !cur.taboo.turnEndsAt) return false;
    if (Date.now() < cur.taboo.turnEndsAt + 1500) return false;
    const msg = makeStreamMsg('system', 'system', 'Time’s up!');
    tx.update(ref, {
      'taboo.phase': 'turn_summary',
      'taboo.turnEndsAt': null,
      'taboo.currentCardId': null,
      'taboo.stream': [...(cur.taboo.stream ?? []), msg].slice(-80),
    });
    return true;
  });
}

export async function tabooUpdateConfig(user: RequestUser, id: string, rawConfig: unknown, passcode?: string | null) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can change table rules');
    if (d.taboo.phase !== 'lobby' && d.taboo.phase !== 'match_over') {
      throw new ApiError(409, 'Finish this match before changing rules');
    }
    const prevFormat = d.taboo.config.format;
    const cfg = cleanTabooConfig({ ...d.taboo.config, ...(rawConfig && typeof rawConfig === 'object' ? rawConfig : {}) });
    const patch: Patch = { 'taboo.config': cfg };
    if (prevFormat !== cfg.format) {
      if (cfg.format === 'coop') {
        patch['taboo.teams'] = { cobalt: [...d.players], pink: [] };
      } else {
        const cobalt: string[] = [];
        const pink: string[] = [];
        d.players.forEach((p, idx) => (idx % 2 === 0 ? cobalt.push(p) : pink.push(p)));
        patch['taboo.teams'] = { cobalt, pink };
      }
    }
    if (cfg.visibility === 'public') {
      patch['taboo.passcodeHash'] = null;
    } else if (typeof passcode === 'string' && passcode.trim().length > 0) {
      patch['taboo.passcodeHash'] = hashPasscode(passcode);
    } else if (!d.taboo.passcodeHash) {
      cfg.visibility = 'public';
      patch['taboo.config'] = cfg;
    }
    tx.update(ref, patch);
  });
}

export async function tabooSwitchTeam(user: RequestUser, id: string, rawTeam: unknown) {
  const target: TabooTeamId = rawTeam === 'pink' ? 'pink' : 'cobalt';
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    if (d.taboo.config.format !== 'teams') return;
    if (d.taboo.phase !== 'lobby' && d.taboo.phase !== 'match_over') {
      throw new ApiError(409, 'Teams are locked while a match is running');
    }
    const nextTeams = {
      cobalt: d.taboo.teams.cobalt.filter((p) => p !== user.uid),
      pink: d.taboo.teams.pink.filter((p) => p !== user.uid),
    };
    nextTeams[target] = [...nextTeams[target], user.uid];
    tx.update(ref, { 'taboo.teams': nextTeams });
  });
}

export async function tabooStartMatch(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can start the match');
    const tb = d.taboo;
    if (tb.phase !== 'lobby' && tb.phase !== 'match_over') {
      throw new ApiError(409, 'A match is already running');
    }
    const cobalt = tb.teams.cobalt.filter((p) => d.players.includes(p));
    const pink = tb.teams.pink.filter((p) => d.players.includes(p));
    if (tb.config.format === 'coop') {
      if (d.players.length < TABOO_MIN_COOP) {
        throw new ApiError(409, `Need at least ${TABOO_MIN_COOP} players for Co-op Blitz`);
      }
      const order = cryptoShuffle(d.players);
      tx.update(ref, {
        status: 'live',
        'taboo.phase': 'handoff',
        'taboo.gameNum': (tb.gameNum ?? 0) + 1,
        'taboo.round': 1,
        'taboo.turnNumber': 1,
        'taboo.totalTurns': tb.config.roundsPerTeam,
        'taboo.activeTeam': 'cobalt',
        'taboo.activeGiverUid': order[0] ?? null,
        'taboo.teams': { cobalt: [...d.players], pink: [] },
        'taboo.teamOrder': { cobalt: order, pink: [] },
        'taboo.teamCursors': { cobalt: 0, pink: 0 },
        'taboo.scores': { cobalt: 0, pink: 0 },
        'taboo.currentCardId': null,
        'taboo.skipsUsedThisTurn': 0,
        'taboo.turnEndsAt': null,
        'taboo.turnLog': [],
        'taboo.stream': [makeStreamMsg('system', 'system', 'Co-op Blitz started! Get ready.')],
        'taboo.overtime': false,
      });
    } else {
      if (cobalt.length < 2 || pink.length < 2) {
        throw new ApiError(409, 'Each team needs at least 2 players to start');
      }
      const cOrder = cryptoShuffle(cobalt);
      const pOrder = cryptoShuffle(pink);
      tx.update(ref, {
        status: 'live',
        'taboo.phase': 'handoff',
        'taboo.gameNum': (tb.gameNum ?? 0) + 1,
        'taboo.round': 1,
        'taboo.turnNumber': 1,
        'taboo.totalTurns': tb.config.roundsPerTeam * 2,
        'taboo.activeTeam': 'cobalt',
        'taboo.activeGiverUid': cOrder[0] ?? null,
        'taboo.teams': { cobalt, pink },
        'taboo.teamOrder': { cobalt: cOrder, pink: pOrder },
        'taboo.teamCursors': { cobalt: 0, pink: 0 },
        'taboo.scores': { cobalt: 0, pink: 0 },
        'taboo.currentCardId': null,
        'taboo.skipsUsedThisTurn': 0,
        'taboo.turnEndsAt': null,
        'taboo.turnLog': [],
        'taboo.stream': [makeStreamMsg('system', 'system', 'Team Battle ready! Team Cobalt goes first.')],
        'taboo.overtime': false,
      });
    }
  });
}

export async function tabooBeginTurn(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const tb = d.taboo;
    if (tb.phase !== 'handoff') throw new ApiError(409, 'Not waiting to start a turn');
    if (user.uid !== tb.activeGiverUid && user.uid !== d.createdBy) {
      throw new ApiError(403, 'Only the clue-giver or host can start this turn');
    }
    const drawn = drawTabooCard(tb.config.category, tb.usedCardIds, (m) => randomInt(m));
    const giverName = tb.activeGiverUid ? (d.names[tb.activeGiverUid] ?? 'Clue-giver') : 'Clue-giver';
    tx.update(ref, {
      'taboo.phase': 'live',
      'taboo.currentCardId': drawn.card.id,
      'taboo.usedCardIds': drawn.usedCardIds.slice(-180),
      'taboo.skipsUsedThisTurn': 0,
      'taboo.turnEndsAt': Date.now() + tb.config.turnSeconds * 1000,
      'taboo.turnLog': [],
      'taboo.stream': [makeStreamMsg('system', 'system', `${giverName} is on the clock — go!`)],
    });
  });
}

export async function tabooSubmitClue(user: RequestUser, id: string, rawText: unknown) {
  const text = cleanText(rawText, TABOO_CLUE_MAX);
  if (!text) return;
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const tb = d.taboo;
    if (tb.phase !== 'live') throw new ApiError(409, 'The turn is not live');
    if (tb.activeGiverUid !== user.uid) throw new ApiError(403, 'Only the clue-giver can send clues');
    if (tb.turnEndsAt && Date.now() > tb.turnEndsAt + 1000) {
      tx.update(ref, {
        'taboo.phase': 'turn_summary',
        'taboo.turnEndsAt': null,
        'taboo.currentCardId': null,
        'taboo.stream': [...(tb.stream ?? []), makeStreamMsg('system', 'system', 'Time’s up!')].slice(-80),
      });
      return;
    }
    const card = cardById(tb.currentCardId);
    if (!card) return;
    const violation = detectTabooViolation(text, card);
    if (violation) {
      const drawn = drawTabooCard(tb.config.category, tb.usedCardIds, (m) => randomInt(m));
      const nextScores = {
        ...tb.scores,
        [tb.activeTeam]: Math.max(0, (tb.scores[tb.activeTeam] ?? 0) - 1),
      };
      const logEntry = {
        cardId: card.id,
        word: card.word,
        category: card.category,
        outcome: 'buzzed' as const,
        byUid: user.uid,
        reason: 'auto' as const,
        offendingWord: violation,
        at: Date.now(),
      };
      const msg = makeStreamMsg(
        'system',
        'buzz',
        `BUZZED (−1)! Forbidden word “${violation}” on ${card.word.toUpperCase()}.`
      );
      tx.update(ref, {
        'taboo.scores': nextScores,
        'taboo.currentCardId': drawn.card.id,
        'taboo.usedCardIds': drawn.usedCardIds.slice(-180),
        'taboo.turnLog': [...tb.turnLog, logEntry],
        'taboo.stream': [...tb.stream, msg].slice(-80),
      });
      return;
    }
    const msg = makeStreamMsg(user.uid, 'clue', text);
    tx.update(ref, { 'taboo.stream': [...tb.stream, msg].slice(-80) });
  });
}

export async function tabooSubmitGuess(user: RequestUser, id: string, rawText: unknown) {
  const text = cleanText(rawText, TABOO_GUESS_MAX);
  if (!text) return;
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const tb = d.taboo;
    if (tb.phase !== 'live') throw new ApiError(409, 'The turn is not live');
    const myTeam = tabooTeamOf(tb, user.uid);
    if (myTeam !== tb.activeTeam || user.uid === tb.activeGiverUid) {
      throw new ApiError(403, 'Only the active team’s guessers can guess');
    }
    if (tb.turnEndsAt && Date.now() > tb.turnEndsAt + 1000) {
      tx.update(ref, {
        'taboo.phase': 'turn_summary',
        'taboo.turnEndsAt': null,
        'taboo.currentCardId': null,
        'taboo.stream': [...(tb.stream ?? []), makeStreamMsg('system', 'system', 'Time’s up!')].slice(-80),
      });
      return;
    }
    const card = cardById(tb.currentCardId);
    if (!card) return;
    const guessMsg = makeStreamMsg(user.uid, 'guess', text);
    if (matchesTabooAnswer(text, card.word)) {
      const drawn = drawTabooCard(tb.config.category, tb.usedCardIds, (m) => randomInt(m));
      const nextScores = {
        ...tb.scores,
        [tb.activeTeam]: (tb.scores[tb.activeTeam] ?? 0) + 1,
      };
      const logEntry = {
        cardId: card.id,
        word: card.word,
        category: card.category,
        outcome: 'got' as const,
        byUid: user.uid,
        reason: null,
        offendingWord: null,
        at: Date.now(),
      };
      const hitMsg = makeStreamMsg('system', 'hit', `${d.names[user.uid] ?? 'Player'} nailed ${card.word.toUpperCase()}! (+1)`);
      tx.update(ref, {
        'taboo.scores': nextScores,
        'taboo.currentCardId': drawn.card.id,
        'taboo.usedCardIds': drawn.usedCardIds.slice(-180),
        'taboo.turnLog': [...tb.turnLog, logEntry],
        'taboo.stream': [...tb.stream, guessMsg, hitMsg].slice(-80),
      });
      return;
    }
    tx.update(ref, { 'taboo.stream': [...tb.stream, guessMsg].slice(-80) });
  });
}

export async function tabooSkipCard(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const tb = d.taboo;
    if (tb.phase !== 'live') throw new ApiError(409, 'The turn is not live');
    if (tb.activeGiverUid !== user.uid) throw new ApiError(403, 'Only the clue-giver can skip');
    if (tb.config.skipLimit > 0 && tb.skipsUsedThisTurn >= tb.config.skipLimit) {
      throw new ApiError(409, 'No skips left this turn');
    }
    const card = cardById(tb.currentCardId);
    if (!card) return;
    const drawn = drawTabooCard(tb.config.category, tb.usedCardIds, (m) => randomInt(m));
    const logEntry = {
      cardId: card.id,
      word: card.word,
      category: card.category,
      outcome: 'skipped' as const,
      byUid: user.uid,
      reason: null,
      offendingWord: null,
      at: Date.now(),
    };
    const msg = makeStreamMsg('system', 'skip', `Skipped ${card.word.toUpperCase()}.`);
    tx.update(ref, {
      'taboo.skipsUsedThisTurn': tb.skipsUsedThisTurn + 1,
      'taboo.currentCardId': drawn.card.id,
      'taboo.usedCardIds': drawn.usedCardIds.slice(-180),
      'taboo.turnLog': [...tb.turnLog, logEntry],
      'taboo.stream': [...tb.stream, msg].slice(-80),
    });
  });
}

export async function tabooWatcherBuzz(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const tb = d.taboo;
    if (tb.phase !== 'live') throw new ApiError(409, 'The turn is not live');
    if (tb.config.format !== 'teams') throw new ApiError(403, 'No opposing team in Co-op Blitz');
    const myTeam = tabooTeamOf(tb, user.uid);
    if (!myTeam || myTeam === tb.activeTeam) throw new ApiError(403, 'Only the opposing team can hit Buzz');
    const card = cardById(tb.currentCardId);
    if (!card) return;
    const drawn = drawTabooCard(tb.config.category, tb.usedCardIds, (m) => randomInt(m));
    const nextScores = {
      ...tb.scores,
      [tb.activeTeam]: Math.max(0, (tb.scores[tb.activeTeam] ?? 0) - 1),
    };
    const logEntry = {
      cardId: card.id,
      word: card.word,
      category: card.category,
      outcome: 'buzzed' as const,
      byUid: user.uid,
      reason: 'watcher' as const,
      offendingWord: null,
      at: Date.now(),
    };
    const msg = makeStreamMsg('system', 'buzz', `${d.names[user.uid] ?? 'Rival'} hit BUZZ (−1) on ${card.word.toUpperCase()}!`);
    tx.update(ref, {
      'taboo.scores': nextScores,
      'taboo.currentCardId': drawn.card.id,
      'taboo.usedCardIds': drawn.usedCardIds.slice(-180),
      'taboo.turnLog': [...tb.turnLog, logEntry],
      'taboo.stream': [...tb.stream, msg].slice(-80),
    });
  });
}

export async function tabooEndTurn(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const tb = d.taboo;
    if (tb.phase !== 'live') return;
    const expired = Boolean(tb.turnEndsAt && Date.now() >= tb.turnEndsAt);
    if (!expired && user.uid !== tb.activeGiverUid && user.uid !== d.createdBy) {
      throw new ApiError(403, 'Wait for the clock to finish');
    }
    const msg = makeStreamMsg('system', 'system', expired ? 'Time’s up!' : 'Turn ended early.');
    tx.update(ref, {
      'taboo.phase': 'turn_summary',
      'taboo.turnEndsAt': null,
      'taboo.currentCardId': null,
      'taboo.stream': [...tb.stream, msg].slice(-80),
    });
  });
}

export async function tabooNextTurn(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    const tb = d.taboo;
    if (tb.phase !== 'turn_summary') return;
    if (user.uid !== d.createdBy && user.uid !== tb.activeGiverUid) {
      throw new ApiError(403, 'Only the host or clue-giver can advance');
    }

    const nextCursors = {
      ...tb.teamCursors,
      [tb.activeTeam]: (tb.teamCursors[tb.activeTeam] ?? 0) + 1,
    };
    const nextTurnNumber = tb.turnNumber + 1;

    if (nextTurnNumber > tb.totalTurns) {
      if (tb.config.format === 'teams' && tb.scores.cobalt === tb.scores.pink && !tb.overtime) {
        const cOrder = tb.teamOrder.cobalt.filter((p) => d.players.includes(p));
        const nextGiver = cOrder.length ? cOrder[nextCursors.cobalt % cOrder.length] : null;
        tx.update(ref, {
          'taboo.phase': 'handoff',
          'taboo.overtime': true,
          'taboo.totalTurns': tb.totalTurns + 2,
          'taboo.turnNumber': nextTurnNumber,
          'taboo.round': tb.round + 1,
          'taboo.activeTeam': 'cobalt',
          'taboo.activeGiverUid': nextGiver,
          'taboo.teamCursors': nextCursors,
          'taboo.turnLog': [],
          'taboo.stream': [makeStreamMsg('system', 'system', 'DEAD HEAT! Sudden Death overtime — 1 turn each.')],
        });
        return;
      }
      tx.update(ref, {
        'taboo.phase': 'match_over',
        'taboo.teamCursors': nextCursors,
        'taboo.currentCardId': null,
        'taboo.turnEndsAt': null,
      });
      return;
    }

    const nextTeam: TabooTeamId = tb.config.format === 'coop' ? 'cobalt' : tb.activeTeam === 'cobalt' ? 'pink' : 'cobalt';
    const nextRound = tb.config.format === 'coop' ? nextTurnNumber : Math.ceil(nextTurnNumber / 2);
    const pool = tb.teamOrder[nextTeam].filter((p) => d.players.includes(p));
    const fallback = tb.teams[nextTeam].filter((p) => d.players.includes(p));
    const order = pool.length ? pool : fallback;
    const nextGiver = order.length ? order[nextCursors[nextTeam] % order.length] : null;

    tx.update(ref, {
      'taboo.phase': 'handoff',
      'taboo.turnNumber': nextTurnNumber,
      'taboo.round': nextRound,
      'taboo.activeTeam': nextTeam,
      'taboo.activeGiverUid': nextGiver,
      'taboo.teamCursors': nextCursors,
      'taboo.turnLog': [],
      'taboo.currentCardId': null,
      'taboo.turnEndsAt': null,
      'taboo.stream': [makeStreamMsg('system', 'system', `Up next: ${nextTeam === 'cobalt' ? 'Team Cobalt' : 'Team Pink'}!`)],
    });
  });
}

export async function tabooKick(user: RequestUser, id: string, targetUid: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    if (d.createdBy !== user.uid) throw new ApiError(403, 'Only the host can free a seat');
    if (targetUid === user.uid) return;
    if (d.taboo.phase !== 'lobby' && d.taboo.phase !== 'match_over') {
      throw new ApiError(409, 'Wait until the match ends');
    }
    tx.update(ref, {
      players: d.players.filter((p) => p !== targetUid),
      activePlayers: (d.activePlayers ?? []).filter((p) => p !== targetUid),
      'taboo.teams': {
        cobalt: d.taboo.teams.cobalt.filter((p) => p !== targetUid),
        pink: d.taboo.teams.pink.filter((p) => p !== targetUid),
      },
      'taboo.teamOrder': {
        cobalt: d.taboo.teamOrder.cobalt.filter((p) => p !== targetUid),
        pink: d.taboo.teamOrder.pink.filter((p) => p !== targetUid),
      },
    });
  });
}

export async function tabooClaimHost(user: RequestUser, id: string) {
  const ref = adminDb.collection(PLAYS).doc(id);
  await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data() as PlayDoc | undefined;
    if (!d || d.game !== 'taboo' || !d.taboo) throw new ApiError(404, 'Table not found');
    mustPlay(d, user.uid);
    if (d.createdBy === user.uid) return;
    if ((d.activePlayers ?? []).includes(d.createdBy)) {
      throw new ApiError(409, 'The host is still at the table');
    }
    tx.update(ref, {
      createdBy: user.uid,
      'taboo.stream': [...(d.taboo.stream ?? []), makeStreamMsg('system', 'system', `${nameOf(user)} took over as host.`)].slice(-80),
    });
  });
}

export interface TabooLobbySummary {
  id: string;
  hostId: string;
  hostName: string;
  playersCount: number;
  maxPlayers: number;
  format: TabooConfig['format'];
  category: string;
  turnSeconds: number;
  roundsPerTeam: number;
  hasPasscode: boolean;
  phase: 'lobby' | 'match_over';
  createdAt: string;
}

/** Open Redacted (Taboo) tables for /lobbies. Single-field equality filter so no composite index is required. */
export async function listOpenTabooLobbies(): Promise<TabooLobbySummary[]> {
  const snap = await adminDb.collection(PLAYS).where('game', '==', 'taboo').limit(80).get();
  const cutoff = Date.now() - 3 * 60 * 60 * 1000;
  const now = Date.now();
  const out: TabooLobbySummary[] = [];

  for (const doc of snap.docs) {
    const d = doc.data() as PlayDoc;
    const tb = d.taboo;
    if (!tb || d.status === 'done') continue;
    if (tb.phase !== 'lobby' && tb.phase !== 'match_over') continue;
    if (!d.players?.length) continue;
    const createdMs = Date.parse(d.createdAt ?? '');
    if (Number.isFinite(createdMs) && createdMs < cutoff) continue;
    if (d.absentClosesAt && now >= d.absentClosesAt && (d.activePlayers?.length ?? 0) === 0) continue;

    out.push({
      id: doc.id,
      hostId: d.createdBy,
      hostName: d.names?.[d.createdBy] ?? 'Host',
      playersCount: d.players.length,
      maxPlayers: tb.config.maxPlayers,
      format: tb.config.format,
      category: tb.config.category,
      turnSeconds: tb.config.turnSeconds,
      roundsPerTeam: tb.config.roundsPerTeam,
      hasPasscode: Boolean(tb.passcodeHash),
      phase: tb.phase,
      createdAt: d.createdAt,
    });
  }

  out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return out;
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
  let notifyAsker: string | null = null;
  await duelTx(user, id, (d, duel) => {
    if (duel.phase !== 'pick') throw new ApiError(409, 'Not the time to pick', { code: 'not_pick' });
    if (duel.chooser !== user.uid) throw new ApiError(403, 'They’re picking this one', { code: 'not_chooser' });
    if (duel.asker && !(d.activePlayers ?? []).includes(duel.asker)) notifyAsker = duel.asker;
    return { [`secrets.${duel.asker}`]: secret, 'duel.phase': 'play', [`startedAt.${duel.asker}`]: Date.now() };
  });
  if (notifyAsker) {
    await enqueueNotification({
      userId: notifyAsker,
      type: 'turn-ready',
      payload: {
        from: user.uid,
        fromDisplayName: nameOf(user),
        playId: id,
        game: 'asks',
        summary: `${nameOf(user)} hid a secret — ask your first question!`,
      },
    }).catch(() => undefined);
  }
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
  if (d.status === 'open' || d.game === 'imposter' || d.game === 'taboo' || d.game === 'bomb' || d.game === 'wavelength' || d.game === 'spymaster' || (d.game === 'quiz' && Boolean(d.quizParty))) {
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
    const end = speed
      ? speedDeadline(s, speed.min, speed.log[p] ?? [], { noBonus: speed.noBonus, letters: speed.letters })
      : s + secs! * 1000;
    if (Date.now() > end + GRACE_MS) patch[`finishedAt.${p}`] = end;
  }
  if (!Object.keys(patch).length) return false;
  await adminDb.collection(PLAYS).doc(id).update(patch);
  return true;
}

async function maybeFinalize(id: string) {
  const { ref, d } = await load(id);
  if (d.status === 'done' || d.game === 'imposter' || d.game === 'taboo' || d.game === 'bomb' || d.game === 'wavelength' || d.game === 'spymaster' || (d.game === 'quiz' && Boolean(d.quizParty))) return;
  const humans = d.players;
  const needed = d.style === 'pvp' || d.style === 'coop' ? 2 : 1;
  if (humans.length < needed || !humans.every((p) => d.finishedAt[p])) return;

  const scores: Record<string, number> = {};
  let winner: string | 'draw' | null = null;
  let bot: NonNullable<PlayDoc['result']>['bot'];
  let quizBotRun: QuizRunRecord | null = null;
  let connectionsBotSummary: { score: number; solvedCount: number; mistakes: number; won: boolean } | null = null;

  if (d.duel?.asker && d.duel.chooser) {
    const log = d.qa?.[d.duel.asker] ?? [];
    const solved = openSolved(log);
    const quit = d.duel.quitter;
    scores[d.duel.asker] = openScore(log);
    scores[d.duel.chooser] = solved ? 0 : log.length;
    winner = quit === null ? 'draw' : quit ? humans.find((p) => p !== quit) ?? null : solved ? d.duel.asker : d.duel.chooser;
  } else if (d.duel) {
    // Left before anyone asked: nobody wins.
    for (const p of humans) scores[p] = 0;
    winner = 'draw';
  } else if (d.game === 'speed') {
    for (const p of humans) scores[p] = speedSolved(d.speed?.log[p] ?? []);
  } else if (d.game === 'flags' && d.flags) {
    for (const p of humans) {
      scores[p] = (d.flags.answers[p] ?? []).reduce((sum, a) => sum + a.points, 0);
    }
    if (d.style === 'bot') {
      const botRun = botFlagRun(d.seed, d.flags, d.bot ?? 'steady');
      bot = { score: botRun.score };
    }
  } else if (d.game === 'outline' && d.outline) {
    for (const p of humans) {
      scores[p] = (d.outline.rounds[p] ?? []).reduce((sum, r) => sum + r.points, 0);
    }
    if (d.style === 'bot') {
      const botRun = botOutlineRun(d.seed, d.outline, d.bot ?? 'steady');
      bot = { score: botRun.score };
    }
  } else if (d.game === 'atlas' && d.atlas) {
    for (const p of humans) {
      scores[p] = (d.atlas.rounds[p] ?? []).reduce((sum, r) => sum + r.points, 0);
    }
    if (d.style === 'bot') {
      const botRun = botAtlasRun(d.seed, d.atlas, d.bot ?? 'steady');
      bot = { score: botRun.score };
    }
  } else if (d.game === 'etymology' && d.etymology) {
    for (const p of humans) {
      scores[p] = (d.etymology.answers[p] ?? []).reduce((sum, a) => sum + a.points, 0);
    }
    if (d.style === 'bot') {
      const botRun = botEtymologyRun(d.seed, d.etymology, d.bot ?? 'steady');
      bot = { score: botRun.score };
    }
  } else if (d.game === 'language' && d.language) {
    for (const p of humans) {
      scores[p] = (d.language.answers[p] ?? []).reduce((sum, a) => sum + a.points, 0);
    }
    if (d.style === 'bot') {
      const botRun = botLanguageRun(d.seed, d.language, d.bot ?? 'steady');
      bot = { score: botRun.score };
    }
  } else if (d.game === 'phrasebook' && d.phrasebook) {
    for (const p of humans) {
      scores[p] = (d.phrasebook.answers[p] ?? []).reduce((sum, a) => sum + a.points, 0);
    }
    if (d.style === 'bot') {
      const botRun = botPhrasebookRun(d.seed, d.phrasebook, d.bot ?? 'steady');
      bot = { score: botRun.score };
    }
  } else if (d.game === 'wordsearch' && d.wordsearch) {
    const puzzle = generateWordSearch(d.seed, d.wordsearch.size, d.wordsearch.themeId);
    if (d.style === 'coop') {
      const teamFound = new Set(humans.flatMap((p) => d.wordsearch!.found?.[p] ?? []));
      const teamHints = humans.reduce((acc, p) => acc + (d.wordsearch!.hints?.[p] ?? 0), 0);
      const startMin = Math.min(...humans.map((p) => d.startedAt[p] ?? Date.now()));
      const endMax = Math.max(...humans.map((p) => d.finishedAt[p] ?? Date.now()));
      const s = wordSearchScore(teamFound.size, puzzle.words.length, Math.max(0, endMax - startMin), teamHints);
      for (const p of humans) scores[p] = s;
    } else {
      for (const p of humans) {
        const foundList = d.wordsearch.found?.[p] ?? [];
        const hints = d.wordsearch.hints?.[p] ?? 0;
        const startAt = d.startedAt[p] ?? d.finishedAt[p] ?? Date.now();
        const endAt = d.finishedAt[p] ?? Date.now();
        scores[p] = wordSearchScore(foundList.length, puzzle.words.length, Math.max(0, endAt - startAt), hints);
      }
    }
    if (d.style === 'bot') {
      const br = botWordSearchRun(d.seed, puzzle, d.bot ?? 'steady');
      bot = { score: br.finalScore, words: br.steps.map((s) => s.word) };
    }
  } else if (d.game === 'quiz' && d.quiz) {
    for (const p of humans) {
      scores[p] = d.quiz.runs[p]?.score ?? 0;
    }
    if (d.style === 'bot') {
      quizBotRun = botQuizRun(d.quiz.deck, quizSeedHash(d.seed), d.quiz.setup.secondsPerQ, d.bot ?? 'steady');
      bot = { score: quizBotRun.score };
    }
  } else if (d.game === 'connections' && d.connections) {
    const puzzle = connectionsPuzzleById(d.connections.puzzleId) ?? connectionsPuzzleForSeed(d.seed);
    for (const p of humans) {
      scores[p] = d.connections.runs[p]?.score ?? 0;
    }
    if (d.style === 'bot') {
      const br = botConnectionsRun(puzzle, d.seed, d.bot ?? 'steady');
      connectionsBotSummary = { score: br.score, solvedCount: br.solvedCount, mistakes: br.mistakes, won: br.won };
      bot = { score: br.score };
    }
  } else if (d.game === 'crossword') {
    const board = makeCrosswordBoard(d.seed);
    if (d.style === 'coop') {
      const teamSolved = [...new Set(humans.flatMap((p) => d.cwSolved?.[p] ?? []))];
      const teamReveals = humans.reduce((sum, p) => sum + (d.cwReveals?.[p] ?? 0), 0);
      const startMin = Math.min(...humans.map((p) => d.startedAt[p] ?? Date.now()));
      const endMax = Math.max(...humans.map((p) => d.finishedAt[p] ?? Date.now()));
      const elapsedSec = Math.max(0, Math.round((endMax - startMin) / 1000));
      const s = crosswordScore(board, teamSolved, teamReveals, elapsedSec);
      for (const p of humans) scores[p] = s;
    } else {
      for (const p of humans) {
        const solvedIds = d.cwSolved?.[p] ?? [];
        const reveals = d.cwReveals?.[p] ?? 0;
        const elapsedSec = Math.max(0, Math.round(((d.finishedAt[p] ?? Date.now()) - (d.startedAt[p] ?? Date.now())) / 1000));
        scores[p] = crosswordScore(board, solvedIds, reveals, elapsedSec);
      }
    }
    if (d.style === 'bot') {
      const run = botCrosswordRun(board, d.seed, d.bot ?? 'steady');
      bot = { score: run.score, words: run.steps.map((s) => s.word) };
    }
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
    if (d.style === 'bot' && d.game !== 'flags' && d.game !== 'outline' && d.game !== 'atlas' && d.game !== 'etymology' && d.game !== 'language' && d.game !== 'phrasebook' && d.game !== 'wordsearch' && d.game !== 'quiz' && d.game !== 'connections') {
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
  } else if (d.style === 'pvp' && d.game === 'flags' && d.flags) {
    const [a, b] = humans;
    const tA = (d.flags.answers[a] ?? []).reduce((s, x) => s + x.elapsedMs, 0);
    const tB = (d.flags.answers[b] ?? []).reduce((s, x) => s + x.elapsedMs, 0);
    winner = scores[a] !== scores[b] ? (scores[a] > scores[b] ? a : b) : tA !== tB ? (tA < tB ? a : b) : 'draw';
  } else if (d.style === 'pvp' && d.game === 'outline' && d.outline) {
    const [a, b] = humans;
    const gA = (d.outline.rounds[a] ?? []).reduce((s, r) => s + r.guesses.length, 0);
    const gB = (d.outline.rounds[b] ?? []).reduce((s, r) => s + r.guesses.length, 0);
    winner = scores[a] !== scores[b] ? (scores[a] > scores[b] ? a : b) : gA !== gB ? (gA < gB ? a : b) : 'draw';
  } else if (d.style === 'pvp' && d.game === 'atlas' && d.atlas) {
    const [a, b] = humans;
    if (scores[a] !== scores[b]) {
      winner = scores[a] > scores[b] ? a : b;
    } else if (d.atlas.mode === 'spot') {
      const capA = (d.atlas.rounds[a] ?? []).filter((r) => r.spot?.capitalHit).length;
      const capB = (d.atlas.rounds[b] ?? []).filter((r) => r.spot?.capitalHit).length;
      const kmA = (d.atlas.rounds[a] ?? []).reduce((s, r) => s + (r.spot?.borderKm ?? 0), 0);
      const kmB = (d.atlas.rounds[b] ?? []).reduce((s, r) => s + (r.spot?.borderKm ?? 0), 0);
      winner = capA !== capB ? (capA > capB ? a : b) : kmA !== kmB ? (kmA < kmB ? a : b) : 'draw';
    } else {
      const tA = (d.atlas.rounds[a] ?? []).reduce((s, r) => s + (r.capital?.elapsedMs ?? 0), 0);
      const tB = (d.atlas.rounds[b] ?? []).reduce((s, r) => s + (r.capital?.elapsedMs ?? 0), 0);
      winner = tA !== tB ? (tA < tB ? a : b) : 'draw';
    }
  } else if (d.style === 'pvp' && d.game === 'etymology' && d.etymology) {
    const [a, b] = humans;
    const tA = (d.etymology.answers[a] ?? []).reduce((s, x) => s + x.elapsedMs, 0);
    const tB = (d.etymology.answers[b] ?? []).reduce((s, x) => s + x.elapsedMs, 0);
    winner = scores[a] !== scores[b] ? (scores[a] > scores[b] ? a : b) : tA !== tB ? (tA < tB ? a : b) : 'draw';
  } else if (d.style === 'pvp' && d.game === 'language' && d.language) {
    const [a, b] = humans;
    const tA = (d.language.answers[a] ?? []).reduce((s, x) => s + x.elapsedMs, 0);
    const tB = (d.language.answers[b] ?? []).reduce((s, x) => s + x.elapsedMs, 0);
    winner = scores[a] !== scores[b] ? (scores[a] > scores[b] ? a : b) : tA !== tB ? (tA < tB ? a : b) : 'draw';
  } else if (d.style === 'pvp' && d.game === 'phrasebook' && d.phrasebook) {
    const [a, b] = humans;
    const tA = (d.phrasebook.answers[a] ?? []).reduce((s, x) => s + x.elapsedMs, 0);
    const tB = (d.phrasebook.answers[b] ?? []).reduce((s, x) => s + x.elapsedMs, 0);
    winner = scores[a] !== scores[b] ? (scores[a] > scores[b] ? a : b) : tA !== tB ? (tA < tB ? a : b) : 'draw';
  } else if (d.style === 'pvp' && d.game === 'wordsearch' && d.wordsearch) {
    const [a, b] = humans;
    const tA = (d.finishedAt[a] ?? Date.now()) - (d.startedAt[a] ?? Date.now());
    const tB = (d.finishedAt[b] ?? Date.now()) - (d.startedAt[b] ?? Date.now());
    winner = scores[a] !== scores[b] ? (scores[a] > scores[b] ? a : b) : tA !== tB ? (tA < tB ? a : b) : 'draw';
  } else if (d.style === 'pvp' && d.game === 'quiz' && d.quiz) {
    const [a, b] = humans;
    const tA = d.quiz.runs[a]?.elapsedMs ?? Number.MAX_SAFE_INTEGER;
    const tB = d.quiz.runs[b]?.elapsedMs ?? Number.MAX_SAFE_INTEGER;
    winner = scores[a] !== scores[b] ? (scores[a] > scores[b] ? a : b) : tA !== tB ? (tA < tB ? a : b) : 'draw';
  } else if (d.style === 'pvp' && d.game === 'connections' && d.connections) {
    const [a, b] = humans;
    const mA = d.connections.runs[a]?.mistakes ?? CONNECTIONS_MAX_MISTAKES;
    const mB = d.connections.runs[b]?.mistakes ?? CONNECTIONS_MAX_MISTAKES;
    const tA = d.connections.runs[a]?.elapsedMs ?? Number.MAX_SAFE_INTEGER;
    const tB = d.connections.runs[b]?.elapsedMs ?? Number.MAX_SAFE_INTEGER;
    winner = scores[a] !== scores[b] ? (scores[a] > scores[b] ? a : b) : mA !== mB ? (mA < mB ? a : b) : tA !== tB ? (tA < tB ? a : b) : 'draw';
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
    const patch: Patch = { status: 'done', result: { scores, winner, ...(bot ? { bot } : {}) } };
    if (quizBotRun) patch['quiz.botRun'] = quizBotRun;
    if (connectionsBotSummary) patch['connections.botRun'] = connectionsBotSummary;
    tx.update(ref, patch);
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

    // Ping any player who stepped away so they know the final results are ready.
    const activeSet = new Set(d.activePlayers ?? []);
    const awayPlayers = humans.filter((p) => !activeSet.has(p));
    await Promise.all(
      awayPlayers.map((to) =>
        enqueueNotification({
          userId: to,
          type: 'match-update',
          payload: {
            from: humans.find((p) => p !== to) ?? to,
            playId: id,
            game: d.game,
            title: 'Results are in!',
            summary: `Your ${d.game === 'asks' ? 'Twenty-One' : d.game} match just wrapped up.`,
          },
        }).catch(() => undefined)
      )
    );
  }
}

/* ── reading ──────────────────────────────────────────────────────────── */

/** What a given reader may see: no secrets, and no rival words until you're finished. */
export async function readPlay(uid: string, id: string) {
  let { d } = await load(id);
  if (d.status !== 'done' && (await sweepAbsence(id, d))) {
    d = (await load(id)).d;
  }
  if (d.status !== 'done' && d.game === 'taboo' && d.taboo && (await sweepTabooTurn(id, d))) {
    d = (await load(id)).d;
  }
  if (d.status !== 'done' && d.game === 'quiz' && d.quizParty && (await sweepQuizPartyQuestion(id, d))) {
    d = (await load(id)).d;
  }
  if (d.status !== 'done' && d.game === 'bomb' && d.bomb && (await sweepBombTurn(id, d))) {
    d = (await load(id)).d;
  }
  if (d.status === 'live' && (await sweepClocks(id, d))) {
    await maybeFinalize(id);
    d = (await load(id)).d;
  }
  return projectPlayView(uid, id, d);
}

function projectPlayView(uid: string, id: string, d: PlayDoc) {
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
  const cwSolved: Record<string, string[]> = {};
  let cwBreakdowns: Record<string, CrosswordScoreBreakdown> | null = null;
  if (d.game === 'crossword') {
    if (d.cwSolved) {
      for (const [p, list] of Object.entries(d.cwSolved)) {
        if (p === uid || done || d.style === 'coop' || meDone) cwSolved[p] = list;
        else cwSolved[p] = [];
      }
    }
    if (done || meDone) {
      const board = makeCrosswordBoard(d.seed);
      cwBreakdowns = {};
      if (d.style === 'coop') {
        const teamSolved = [...new Set(d.players.flatMap((p) => d.cwSolved?.[p] ?? []))];
        const teamReveals = d.players.reduce((acc, p) => acc + (d.cwReveals?.[p] ?? 0), 0);
        const startMin = Math.min(...d.players.map((p) => d.startedAt[p] ?? Date.now()));
        const endMax = Math.max(...d.players.map((p) => d.finishedAt[p] ?? Date.now()));
        const elapsedSec = Math.max(0, Math.round((endMax - startMin) / 1000));
        const bd = crosswordScoreBreakdown(board, teamSolved, teamReveals, elapsedSec);
        for (const p of d.players) cwBreakdowns[p] = bd;
      } else {
        for (const p of d.players) {
          if (!done && p !== uid) continue;
          const solvedIds = d.cwSolved?.[p] ?? [];
          const reveals = d.cwReveals?.[p] ?? 0;
          const startAt = d.startedAt[p] ?? d.finishedAt[p] ?? Date.now();
          const endAt = d.finishedAt[p] ?? Date.now();
          const elapsedSec = Math.max(0, Math.round((endAt - startAt) / 1000));
          cwBreakdowns[p] = crosswordScoreBreakdown(board, solvedIds, reveals, elapsedSec);
        }
        if (d.style === 'bot' && done) {
          const run = botCrosswordRun(board, d.seed, d.bot ?? 'steady');
          cwBreakdowns.bot = crosswordScoreBreakdown(
            board,
            run.steps.map((s) => s.entryId),
            run.reveals,
            run.elapsedSec
          );
        }
      }
    }
  }
  let imposter: ImposterClientState | null = null;
  if (d.game === 'imposter' && d.imposter) {
    const imp = d.imposter;
    const seated = d.players.includes(uid);
    const isImposter = seated && imp.imposterIds.includes(uid);
    const isReveal = imp.phase === 'reveal';
    const isLastGuess = imp.phase === 'last_guess';
    const order = imp.turnOrder.filter((p) => d.players.includes(p));
    const currentSpeaker =
      imp.phase === 'clues' && order.length > 0 ? order[imp.turnIndex % order.length] : null;
    const currentClueLap = order.length > 0 ? Math.floor(imp.turnIndex / order.length) + 1 : 1;
    imposter = {
      phase: imp.phase,
      config: imp.config,
      hasPasscode: Boolean(imp.passcodeHash),
      round: imp.round ?? 0,
      myRole: !seated || imp.phase === 'lobby' ? null : isImposter ? 'imposter' : 'crew',
      // Secret word is ONLY revealed to crewmates (and to everyone once phase === 'reveal').
      secretWord: isReveal || (seated && !isImposter && imp.phase !== 'lobby') ? imp.secretWord : null,
      category:
        isReveal || (seated && imp.phase !== 'lobby' && (!isImposter || imp.config.imposterHint))
          ? imp.secretCategory
          : null,
      fellowImposters: isImposter ? imp.imposterIds.filter((p) => p !== uid) : [],
      imposterIds: isReveal ? imp.imposterIds : isLastGuess && imp.caughtImposterId ? [imp.caughtImposterId] : [],
      readyIds: imp.readyIds ?? [],
      turnOrder: order,
      turnIndex: imp.turnIndex ?? 0,
      currentSpeaker,
      currentClueLap,
      clues: imp.clues ?? [],
      votedIds: Object.keys(imp.votes ?? {}),
      myVote: seated ? (imp.votes?.[uid] ?? null) : null,
      votes: isReveal || isLastGuess ? (imp.votes ?? {}) : null,
      caughtImposterId: imp.caughtImposterId ?? null,
      scores: imp.scores ?? {},
      outcome: isReveal ? imp.outcome : null,
      chat: imp.chat ?? [],
    };
  }
  let taboo: TabooClientState | null = null;
  if (d.game === 'taboo' && d.taboo) {
    const tb = d.taboo;
    const myTeam = tabooTeamOf(tb, uid);
    const myRole: TabooClientState['myRole'] = !d.players.includes(uid)
      ? null
      : tb.phase === 'live' || tb.phase === 'handoff'
        ? tb.activeGiverUid === uid
          ? 'giver'
          : myTeam === tb.activeTeam
            ? 'guesser'
            : 'watcher'
        : null;
    const card = cardById(tb.currentCardId);
    const showCard = Boolean(card && tb.phase === 'live' && (myRole === 'giver' || myRole === 'watcher'));
    taboo = {
      phase: tb.phase,
      config: tb.config,
      hasPasscode: Boolean(tb.passcodeHash),
      gameNum: tb.gameNum,
      round: tb.round,
      totalTurns: tb.totalTurns,
      turnNumber: tb.turnNumber,
      activeTeam: tb.activeTeam,
      activeGiverUid: tb.activeGiverUid,
      teams: tb.teams,
      scores: tb.scores,
      myTeam,
      myRole,
      // Strictly strip secret word and forbidden words for guessers during 'live'!
      currentCard: showCard ? card : null,
      currentCardMeta: card ? { category: card.category, difficulty: card.difficulty } : null,
      skipsUsedThisTurn: tb.skipsUsedThisTurn,
      turnEndsAt: tb.turnEndsAt,
      turnLog: tb.turnLog,
      stream: tb.stream,
      overtime: tb.overtime,
    };
  }
  let quiz: QuizClientState | null = null;
  if (d.game === 'quiz' && d.quiz) {
    const rivalId = other;
    const rivalFull = rivalId ? (d.quiz.runs[rivalId] ?? null) : null;
    quiz = {
      setup: d.quiz.setup,
      deck: d.quiz.deck,
      myRun: d.quiz.runs[uid] ?? null,
      myStartedAt: d.startedAt[uid] ?? null,
      rivalId,
      rivalProgress: rivalId
        ? {
            answered: rivalFull?.answers.length ?? 0,
            score: rivalFull?.score ?? 0,
            done: Boolean(d.finishedAt[rivalId]),
          }
        : null,
      rivalRun: done || meDone ? rivalFull : null,
      botRun: done ? (d.quiz.botRun ?? null) : null,
    };
  }
  let quizParty: QuizPartyClientState | null = null;
  if (d.game === 'quiz' && d.quizParty) {
    const qp = d.quizParty;
    const qObj = qp.phase === 'question' || qp.phase === 'reveal' ? quizQuestionById(qp.deck[qp.questionIndex]) : null;
    let optionCounts: [number, number, number, number] | null = null;
    if (qp.phase === 'reveal') {
      const countsArr: [number, number, number, number] = [0, 0, 0, 0];
      for (const ans of Object.values(qp.answers ?? {})) {
        if (ans.choiceIndex >= 0 && ans.choiceIndex <= 3) countsArr[ans.choiceIndex] += 1;
      }
      optionCounts = countsArr;
    }
    const uidHash = quizSeedHash(`${id}:${qp.round}:${qp.questionIndex}:${uid}`);
    quizParty = {
      phase: qp.phase,
      round: qp.round,
      setup: qp.setup,
      questionIndex: qp.questionIndex,
      totalQuestions: qp.deck.length || qp.setup.count,
      questionEndsAt: qp.questionEndsAt,
      revealEndsAt: qp.revealEndsAt,
      isPublic: qp.isPublic,
      requiresPasscode: Boolean(qp.passcodeHash),
      players: qp.players,
      answeredUids: Object.keys(qp.answers ?? {}),
      myAnswer: qp.answers?.[uid] ?? null,
      // Strict projection: never leak answerIndex or quip during 'question'!
      currentQuestion: qObj
        ? qp.phase === 'reveal'
          ? {
              id: qObj.id,
              category: qObj.category,
              prompt: qObj.prompt,
              options: qObj.options,
              difficulty: qObj.difficulty,
              answerIndex: qObj.answerIndex,
              quip: qObj.quip,
            }
          : {
              id: qObj.id,
              category: qObj.category,
              prompt: qObj.prompt,
              options: qObj.options,
              difficulty: qObj.difficulty,
            }
        : null,
      optionCounts,
      revealAnswers: qp.phase === 'reveal' ? qp.answers : null,
      fiftyFiftySeed: uidHash,
      myRedacted: qp.fiftyBlots?.[uid] ?? null,
    };
  }
  let bomb: BombClientState | null = null;
  if (d.game === 'bomb' && d.bomb) {
    const b = d.bomb;
    bomb = {
      phase: b.phase,
      round: b.round,
      config: b.config,
      hasPasscode: Boolean(b.passcodeHash),
      turnOrder: b.turnOrder,
      activeUid: b.activeUid,
      turnNumber: b.turnNumber,
      syllable: b.syllable,
      tier: b.tier,
      fuseMs: b.fuseMs,
      turnEndsAt: b.turnEndsAt,
      consecutiveFails: b.consecutiveFails,
      usedWordsCount: b.usedWords.length,
      recentWords: b.usedWords.slice(-12),
      players: b.players,
      winnerUid: b.winnerUid,
      feed: b.feed,
      startedAt: b.startedAt,
      finishedAt: b.finishedAt,
    };
  }
  let connections: ConnectionsClientState | null = null;
  if (d.game === 'connections' && d.connections) {
    const puzzle = connectionsPuzzleById(d.connections.puzzleId) ?? connectionsPuzzleForSeed(d.seed);
    const myRun = d.connections.runs[uid] ?? null;
    const rivalId = other;
    const rivalFull = rivalId ? (d.connections.runs[rivalId] ?? null) : null;
    const solvedSet = new Set(myRun?.solvedTiers ?? []);
    // Strict anti-cheat: only reveal unsolved category titles/words after done or meDone!
    const visibleGroups =
      done || meDone
        ? puzzle.groups
        : puzzle.groups.filter((g) => solvedSet.has(g.tier));
    connections = {
      puzzleId: puzzle.id,
      puzzleTitle: puzzle.title,
      tiles: shuffledTilesForPuzzle(puzzle, d.seed),
      solvedGroups: visibleGroups,
      myRun,
      myStartedAt: d.startedAt[uid] ?? null,
      rivalId,
      rivalProgress: rivalId
        ? {
            solved: rivalFull?.solvedTiers.length ?? 0,
            mistakes: rivalFull?.mistakes ?? 0,
            score: rivalFull?.score ?? 0,
            done: Boolean(d.finishedAt[rivalId]),
          }
        : null,
      rivalRun: done || meDone ? rivalFull : null,
      botRun: done ? (d.connections.botRun ?? null) : null,
    };
  }
  let wavelength: WavelengthClientState | null = null;
  if (d.game === 'wavelength' && d.wavelength) {
    const wl = d.wavelength;
    const isPsychic = wl.psychicUid === uid;
    const revealed = wl.phase === 'reveal' || wl.phase === 'podium';
    wavelength = {
      phase: wl.phase,
      gameNum: wl.gameNum,
      round: wl.round,
      config: wl.config,
      hasPasscode: Boolean(wl.passcodeHash),
      psychicUid: wl.psychicUid,
      card: wavelengthCardById(wl.currentCardId),
      // Strict anti-cheat: never leak hidden target to non-Psychics before reveal!
      target: revealed || isPsychic ? wl.target : null,
      clue: wl.clue,
      redrewThisTurn: wl.redrewThisTurn,
      lockedUids: Object.keys(wl.guesses ?? {}),
      myGuess: wl.guesses?.[uid] ?? null,
      guesses: revealed ? wl.guesses : null,
      scores: wl.scores,
      lastRound: wl.lastRound,
      history: wl.history ?? [],
    };
  }
  let spymaster: SpyClientState | null = null;
  if (d.game === 'spymaster' && d.spymaster) {
    const sp = d.spymaster;
    const myTeam = spyTeamOf(sp, uid);
    const isChief = Boolean(myTeam && sp.chiefs[myTeam] === uid);
    const showAll = isChief || sp.phase === 'over';
    spymaster = {
      phase: sp.phase,
      gameNum: sp.gameNum,
      config: sp.config,
      hasPasscode: Boolean(sp.passcodeHash),
      teams: sp.teams,
      chiefs: sp.chiefs,
      // Strict anti-cheat: strip unrevealed card roles from Reporters & spectators until Chief/game-over!
      cards: (sp.cards ?? []).map((c) => ({
        word: c.word,
        role: c.revealed || showAll ? c.role : null,
        revealed: c.revealed,
        revealedBy: c.revealedBy ?? null,
      })),
      startingTeam: sp.startingTeam,
      activeTeam: sp.activeTeam,
      currentClue: sp.currentClue,
      guessesMade: sp.guessesMade,
      guessesRemaining: sp.guessesRemaining,
      remaining: sp.remaining,
      coopTurnsLeft: sp.coopTurnsLeft,
      marks: sp.marks ?? {},
      winner: sp.winner,
      endReason: sp.endReason,
      log: sp.log ?? [],
      myTeam,
      isChief,
    };
  }
  return {
    id,
    game: d.game,
    variant: (d.variant ?? 'letters') as AsksVariant,
    crosswordVariant: (d.crosswordVariant ?? 'clues') as CrosswordVariant,
    cwSolved,
    cwReveals: d.cwReveals ?? {},
    cwChat: d.game === 'crossword' ? (d.cwChat ?? []) : [],
    cwBreakdowns,
    imposter,
    taboo,
    quiz,
    quizParty,
    bomb,
    connections,
    wavelength,
    spymaster,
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
    invitedUids: Array.from(new Set([...(d.invitedUids ?? []), ...(d.invitee ? [d.invitee] : [])])),
    isPublic: Boolean(d.isPublic),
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
    /** Flag Dash: setup and answers (rival answers stripped until done/meDone). */
    flags: d.game === 'flags' && d.flags
      ? {
          region: d.flags.region,
          inputMode: d.flags.inputMode,
          count: d.flags.count,
          answers: Object.fromEntries(
            Object.entries(d.flags.answers ?? {}).map(([p, list]) => [
              p,
              p === uid || done || meDone ? list : [],
            ])
          ),
          answerCounts: Object.fromEntries(
            Object.entries(d.flags.answers ?? {}).map(([p, list]) => [p, list.length])
          ),
        }
      : null,
    /** Borderline: setup and rounds (rival rounds stripped until done/meDone). */
    outline: d.game === 'outline' && d.outline
      ? {
          region: d.outline.region,
          count: d.outline.count,
          difficulty: d.outline.difficulty ?? 'standard',
          rounds: Object.fromEntries(
            Object.entries(d.outline.rounds ?? {}).map(([p, list]) => [
              p,
              p === uid || done || meDone ? list : [],
            ])
          ),
          completedCounts: Object.fromEntries(
            Object.entries(d.outline.rounds ?? {}).map(([p, list]) => [
              p,
              list.filter((r) => r.solved || r.skipped || r.guesses.length >= OUTLINE_MAX_TRIES).length,
            ])
          ),
        }
      : null,
    /** Atlas Spin: setup and rounds (rival rounds stripped until done/meDone). */
    atlas: d.game === 'atlas' && d.atlas
      ? {
          mode: d.atlas.mode,
          region: d.atlas.region,
          inputMode: d.atlas.inputMode,
          count: d.atlas.count,
          rounds: Object.fromEntries(
            Object.entries(d.atlas.rounds ?? {}).map(([p, list]) => [
              p,
              p === uid || done || meDone ? list : [],
            ])
          ),
          completedCounts: Object.fromEntries(
            Object.entries(d.atlas.rounds ?? {}).map(([p, list]) => [p, list.length])
          ),
        }
      : null,
    /** Rootline: setup, answers (rival stripped until done/meDone), and own hints. */
    etymology: d.game === 'etymology' && d.etymology
      ? {
          category: d.etymology.category,
          count: d.etymology.count,
          inputMode: d.etymology.inputMode,
          answers: Object.fromEntries(
            Object.entries(d.etymology.answers ?? {}).map(([p, list]) => [
              p,
              p === uid || done || meDone ? list : [],
            ])
          ),
          hints: d.etymology.hints?.[uid] ? { [uid]: d.etymology.hints[uid] } : {},
          answerCounts: Object.fromEntries(
            Object.entries(d.etymology.answers ?? {}).map(([p, list]) => [p, list.length])
          ),
        }
      : null,
    /** Foreign Press: setup, answers (rival stripped until done/meDone), and own hints. */
    language: d.game === 'language' && d.language
      ? {
          tier: d.language.tier,
          format: d.language.format,
          presentation: d.language.presentation === 'print' ? ('print' as const) : ('radio' as const),
          inputMode: d.language.inputMode ?? ('type' as const),
          count: d.language.count,
          answers: Object.fromEntries(
            Object.entries(d.language.answers ?? {}).map(([p, list]) => [
              p,
              p === uid || done || meDone ? list : [],
            ])
          ),
          hints: d.language.hints?.[uid] ? { [uid]: d.language.hints[uid] } : {},
          answerCounts: Object.fromEntries(
            Object.entries(d.language.answers ?? {}).map(([p, list]) => [p, list.length])
          ),
        }
      : null,
    /** Phrasebook: setup, answers (rival stripped until done/meDone), and own hints. */
    phrasebook: d.game === 'phrasebook' && d.phrasebook
      ? {
          lang: d.phrasebook.lang,
          tier: d.phrasebook.tier,
          focus: d.phrasebook.focus,
          count: d.phrasebook.count,
          answers: Object.fromEntries(
            Object.entries(d.phrasebook.answers ?? {}).map(([p, list]) => [
              p,
              p === uid || done || meDone ? list : [],
            ])
          ),
          hints: d.phrasebook.hints?.[uid] ? { [uid]: d.phrasebook.hints[uid] } : {},
          answerCounts: Object.fromEntries(
            Object.entries(d.phrasebook.answers ?? {}).map(([p, list]) => [p, list.length])
          ),
        }
      : null,
    /** Word Search: setup, found words (visible live in co-op; stripped for pvp until done/meDone), and hints. */
    wordsearch: d.game === 'wordsearch' && d.wordsearch
      ? {
          size: d.wordsearch.size,
          themeId: d.wordsearch.themeId ?? null,
          found: Object.fromEntries(
            Object.entries(d.wordsearch.found ?? {}).map(([p, list]) => [
              p,
              p === uid || done || meDone || d.style === 'coop' ? list : [],
            ])
          ),
          foundCounts: Object.fromEntries(
            Object.entries(d.wordsearch.found ?? {}).map(([p, list]) => [p, list.length])
          ),
          hints: d.wordsearch.hints ?? {},
        }
      : null,
  };
}

export type PlayView = ReturnType<typeof projectPlayView>;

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
    crosswordVariant: d.crosswordVariant,
    speed: d.speed ? { min: d.speed.min, letters: d.speed.letters, ...(d.speed.difficulty ? { difficulty: d.speed.difficulty } : {}) } : null,
    flags: d.flags ? { region: d.flags.region, inputMode: d.flags.inputMode, count: d.flags.count } : null,
    outline: d.outline ? { region: d.outline.region, count: d.outline.count, difficulty: d.outline.difficulty ?? 'standard' } : null,
    atlas: d.atlas ? { mode: d.atlas.mode, region: d.atlas.region, inputMode: d.atlas.inputMode, count: d.atlas.count } : null,
    etymology: d.etymology ? { category: d.etymology.category, count: d.etymology.count, inputMode: d.etymology.inputMode } : null,
    language: d.language
      ? {
          tier: d.language.tier,
          format: d.language.format,
          presentation: d.language.presentation === 'print' ? ('print' as const) : ('radio' as const),
          inputMode: d.language.inputMode ?? ('type' as const),
          count: d.language.count,
        }
      : null,
    phrasebook: d.phrasebook
      ? {
          lang: d.phrasebook.lang,
          tier: d.phrasebook.tier,
          focus: d.phrasebook.focus,
          count: d.phrasebook.count,
        }
      : null,
    wordsearch: d.wordsearch ? { size: d.wordsearch.size, themeId: d.wordsearch.themeId ?? null } : null,
    quiz: d.quiz ? d.quiz.setup : null,
  });
  await ref.update({ rematchId: newId });
  return newId;
}
