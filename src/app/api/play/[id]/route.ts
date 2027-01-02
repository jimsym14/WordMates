import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import {
  answerOpen,
  askOpen,
  askQuestion,
  bombBotStep,
  bombClaimHost,
  bombKick,
  bombStart,
  bombSubmitWord,
  bombTickTimeout,
  bombUpdateConfig,
  crosswordChat,
  duelAgree,
  duelMethod,
  duelNext,
  duelRoll,
  duelSecret,
  finishPlay,
  imposterChat,
  imposterClaimHost,
  imposterClue,
  imposterKick,
  imposterLastGuess,
  imposterReady,
  imposterResetScores,
  imposterSkipTurn,
  imposterStart,
  imposterTallyNow,
  imposterUpdateConfig,
  imposterVote,
  inviteToPlay,
  joinPlay,
  leavePlay,
  markPlayPresence,
  quizPartyAnswer,
  quizPartyClaimHost,
  quizPartyKick,
  quizPartyNext,
  quizPartyReveal,
  quizPartyStart,
  quizPartyUpdateConfig,
  quizPartyUseFiftyFifty,
  readPlay,
  rematch,
  revealCrosswordHint,
  setPlayVisibility,
  spyClaimHost,
  spyEndTurn,
  spyGuessCard,
  spyKick,
  spySetRole,
  spySkipTurn,
  spyStart,
  spySubmitClue,
  spySwitchTeam,
  spyToggleMark,
  spyUpdateConfig,
  speedStep,
  startPlay,
  submitConnectionsGuess,
  submitCrosswordWord,
  submitFlagAnswer,
  submitOutlineGuess,
  skipOutlineRound,
  submitAtlasSpot,
  submitAtlasCapital,
  unlockEtymologyHint,
  submitEtymologyAnswer,
  unlockLanguageHint,
  submitLanguageAnswer,
  unlockPhrasebookHint,
  submitPhrasebookAnswer,
  unlockWordSearchHint,
  submitWordSearchWord,
  submitQuizAnswer,
  submitWord,
  switchPlayToBot,
  switchPlayToSolo,
  tabooBeginTurn,
  tabooClaimHost,
  tabooEndTurn,
  tabooKick,
  tabooNextTurn,
  tabooSkipCard,
  tabooStartMatch,
  tabooSubmitClue,
  tabooSubmitGuess,
  tabooSwitchTeam,
  tabooUpdateConfig,
  tabooWatcherBuzz,
  unlockConnectionsHint,
  unlockOutlineHint,
  wlClaimHost,
  wlKick,
  wlNextRound,
  wlRedrawCard,
  wlRevealNow,
  wlSkipPsychic,
  wlStart,
  wlSubmitClue,
  wlSubmitGuess,
  wlUpdateConfig,
} from '@/lib/play/server';
import { parseAsk } from '@/lib/play/engine';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Ctx) {
  try {
    const user = await requireRequestUser(request);
    const { id } = await params;
    return NextResponse.json(await readPlay(user.uid, id));
  } catch (error) {
    return handleApiError(error);
  }
}

/** One endpoint for every move across all word games, Speed, Crossword, and Imposter. */
export async function POST(request: NextRequest, { params }: Ctx) {
  try {
    const user = await requireRequestUser(request);
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const wordForThem = typeof body.wordForThem === 'string' ? body.wordForThem : null;
    const passcode = typeof body.passcode === 'string' ? body.passcode : null;
    switch (body.action) {
      case 'leave':
        return NextResponse.json(await leavePlay(user, id));
      case 'here':
        return NextResponse.json(await markPlayPresence(user, id, true));
      case 'away':
        return NextResponse.json(await markPlayPresence(user, id, false));
      case 'join':
        await joinPlay(user, id, wordForThem, passcode);
        break;
      case 'invite':
        await inviteToPlay(user, id, body.friendIds ?? body.friendId);
        break;
      case 'visibility':
        await setPlayVisibility(user, id, body.isPublic === true);
        break;
      case 'switch_to_bot':
        await switchPlayToBot(user, id, body.bot);
        break;
      case 'switch_to_solo':
        await switchPlayToSolo(user, id);
        break;
      case 'start':
        await startPlay(user, id);
        break;
      case 'word':
        return NextResponse.json(await submitWord(user, id, String(body.word ?? '')));
      case 'cw_word':
        await submitCrosswordWord(user, id, String(body.entryId ?? ''), String(body.word ?? ''));
        break;
      case 'cw_reveal':
        await revealCrosswordHint(user, id);
        break;
      case 'cw_chat':
        await crosswordChat(user, id, body.text, body.kind);
        break;
      case 'imp_config':
        await imposterUpdateConfig(user, id, body.config, passcode);
        break;
      case 'imp_start':
        await imposterStart(user, id);
        break;
      case 'imp_ready':
        await imposterReady(user, id, body.forceStart === true);
        break;
      case 'imp_clue':
        await imposterClue(user, id, body.text);
        break;
      case 'imp_skip':
        await imposterSkipTurn(user, id);
        break;
      case 'imp_vote':
        await imposterVote(user, id, body.target);
        break;
      case 'imp_tally':
        await imposterTallyNow(user, id);
        break;
      case 'imp_guess':
        await imposterLastGuess(user, id, body.guess, body.giveUp === true);
        break;
      case 'imp_chat':
        await imposterChat(user, id, body.text);
        break;
      case 'imp_kick':
        await imposterKick(user, id, String(body.target ?? ''));
        break;
      case 'imp_claim_host':
        await imposterClaimHost(user, id);
        break;
      case 'imp_reset_scores':
        await imposterResetScores(user, id);
        break;
      case 'taboo_config':
        await tabooUpdateConfig(user, id, body.config, passcode);
        break;
      case 'taboo_team':
        await tabooSwitchTeam(user, id, body.team);
        break;
      case 'taboo_start':
        await tabooStartMatch(user, id);
        break;
      case 'taboo_begin_turn':
        await tabooBeginTurn(user, id);
        break;
      case 'taboo_clue':
        await tabooSubmitClue(user, id, body.text);
        break;
      case 'taboo_guess':
        await tabooSubmitGuess(user, id, body.text);
        break;
      case 'taboo_skip':
        await tabooSkipCard(user, id);
        break;
      case 'taboo_buzz':
        await tabooWatcherBuzz(user, id);
        break;
      case 'taboo_end_turn':
        await tabooEndTurn(user, id);
        break;
      case 'taboo_next_turn':
        await tabooNextTurn(user, id);
        break;
      case 'taboo_kick':
        await tabooKick(user, id, String(body.target ?? ''));
        break;
      case 'taboo_claim_host':
        await tabooClaimHost(user, id);
        break;
      case 'flag_answer': {
        const r = await submitFlagAnswer(user, id, Number(body.index), body.guess, body.elapsedMs, body.hintUsed);
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'outline_hint':
        await unlockOutlineHint(user, id, Number(body.index));
        break;
      case 'outline_guess': {
        const r = await submitOutlineGuess(user, id, Number(body.index), body.guess);
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'outline_skip': {
        const r = await skipOutlineRound(user, id, Number(body.index));
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'atlas_spot': {
        const r = await submitAtlasSpot(user, id, Number(body.index), Number(body.lat), Number(body.lon));
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'atlas_capital': {
        const r = await submitAtlasCapital(user, id, Number(body.index), body.guess, body.elapsedMs);
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'etymology_hint':
        await unlockEtymologyHint(user, id, Number(body.index));
        break;
      case 'etymology_answer': {
        const r = await submitEtymologyAnswer(user, id, Number(body.index), body.guess, body.elapsedMs, body.hintUsed);
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'language_hint':
        await unlockLanguageHint(user, id, Number(body.index));
        break;
      case 'phrasebook_hint':
        await unlockPhrasebookHint(user, id, Number(body.index));
        break;
      case 'phrasebook_answer': {
        const r = await submitPhrasebookAnswer(user, id, Number(body.index), body.guess, body.elapsedMs, body.hintUsed);
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'ws_hint':
        await unlockWordSearchHint(user, id);
        break;
      case 'ws_word': {
        const r = await submitWordSearchWord(user, id, body.word);
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'language_answer': {
        const r = await submitLanguageAnswer(user, id, Number(body.index), body.guess, body.elapsedMs, body.hintsUsed);
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'quiz_answer': {
        const r = await submitQuizAnswer(
          user,
          id,
          Number(body.index),
          Number(body.choiceIndex),
          body.elapsedMs,
          body.doubled === true,
          body.usedFiftyFifty === true,
        );
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'quiz_party_config':
        await quizPartyUpdateConfig(user, id, body.config, passcode);
        break;
      case 'quiz_party_start':
        await quizPartyStart(user, id);
        break;
      case 'quiz_party_answer':
        await quizPartyAnswer(
          user,
          id,
          Number(body.index),
          Number(body.choiceIndex),
          body.elapsedMs,
          body.doubled === true,
          body.usedFiftyFifty === true,
        );
        break;
      case 'quiz_party_fifty':
        await quizPartyUseFiftyFifty(user, id);
        break;
      case 'quiz_party_reveal':
        await quizPartyReveal(user, id);
        break;
      case 'quiz_party_next':
        await quizPartyNext(user, id);
        break;
      case 'quiz_party_kick':
        await quizPartyKick(user, id, String(body.target ?? ''));
        break;
      case 'quiz_party_claim_host':
        await quizPartyClaimHost(user, id);
        break;
      case 'bomb_config':
        await bombUpdateConfig(user, id, body.config, passcode);
        break;
      case 'bomb_start':
        await bombStart(user, id);
        break;
      case 'bomb_word': {
        const r = await bombSubmitWord(user, id, body.word);
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'bomb_tick':
        await bombTickTimeout(user, id);
        break;
      case 'bomb_bot_step':
        await bombBotStep(user, id);
        break;
      case 'bomb_kick':
        await bombKick(user, id, String(body.target ?? ''));
        break;
      case 'bomb_claim_host':
        await bombClaimHost(user, id);
        break;
      case 'connections_guess': {
        const r = await submitConnectionsGuess(user, id, body.words);
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'connections_hint':
        await unlockConnectionsHint(user, id);
        break;
      case 'wl_config':
        await wlUpdateConfig(user, id, body.config, passcode);
        break;
      case 'wl_start':
        await wlStart(user, id);
        break;
      case 'wl_redraw':
        await wlRedrawCard(user, id);
        break;
      case 'wl_clue':
        await wlSubmitClue(user, id, body.clue);
        break;
      case 'wl_guess':
        await wlSubmitGuess(user, id, body.value);
        break;
      case 'wl_reveal':
        await wlRevealNow(user, id);
        break;
      case 'wl_skip':
        await wlSkipPsychic(user, id);
        break;
      case 'wl_next':
        await wlNextRound(user, id);
        break;
      case 'wl_kick':
        await wlKick(user, id, String(body.target ?? ''));
        break;
      case 'wl_claim_host':
        await wlClaimHost(user, id);
        break;
      case 'spy_config':
        await spyUpdateConfig(user, id, body.config, passcode);
        break;
      case 'spy_team':
        await spySwitchTeam(user, id, body.team);
        break;
      case 'spy_role':
        await spySetRole(user, id, body.role);
        break;
      case 'spy_start':
        await spyStart(user, id);
        break;
      case 'spy_clue':
        await spySubmitClue(user, id, body.word, body.count);
        break;
      case 'spy_mark':
        await spyToggleMark(user, id, body.index);
        break;
      case 'spy_guess':
        await spyGuessCard(user, id, body.index);
        break;
      case 'spy_pass':
        await spyEndTurn(user, id);
        break;
      case 'spy_skip':
        await spySkipTurn(user, id);
        break;
      case 'spy_kick':
        await spyKick(user, id, String(body.target ?? ''));
        break;
      case 'spy_claim_host':
        await spyClaimHost(user, id);
        break;
      case 'speed': {
        const r = await speedStep(user, id, Number(body.index), Number(body.tries), body.guess);
        return NextResponse.json({ ...r, view: await readPlay(user.uid, id) });
      }
      case 'ask': {
        const ask = parseAsk(body.ask);
        if (!ask) throw new ApiError(400, 'Bad question');
        return NextResponse.json(await askQuestion(user, id, ask));
      }
      case 'question':
        await askOpen(user, id, body.text, body.guess === true);
        break;
      case 'answer':
        await answerOpen(user, id, Number(body.index), body.answer, body.note);
        break;
      case 'roll':
        await duelRoll(user, id);
        break;
      case 'method':
        await duelMethod(user, id, body.method);
        break;
      case 'agree':
        await duelAgree(user, id, body.asker);
        break;
      case 'secret':
        await duelSecret(user, id, body.secret);
        break;
      case 'next':
        await duelNext(user, id, body.vote);
        break;
      case 'finish':
        await finishPlay(user, id, { noContest: body.noContest === true });
        break;
      case 'rematch':
        return NextResponse.json({ id: await rematch(user, id, wordForThem) });
      default:
        throw new ApiError(400, 'Unknown action');
    }
    return NextResponse.json(await readPlay(user.uid, id));
  } catch (error) {
    return handleApiError(error);
  }
}
