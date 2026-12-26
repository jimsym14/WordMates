import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import {
  answerOpen,
  askOpen,
  askQuestion,
  crosswordChat,
  duelAgree,
  duelMethod,
  duelNext,
  duelRoll,
  duelSecret,
  finishPlay,
  imposterChat,
  imposterClue,
  imposterKick,
  imposterLastGuess,
  imposterReady,
  imposterSkipTurn,
  imposterStart,
  imposterTallyNow,
  imposterUpdateConfig,
  imposterVote,
  joinPlay,
  leavePlay,
  markPlayPresence,
  readPlay,
  rematch,
  revealCrosswordHint,
  speedStep,
  startPlay,
  submitCrosswordWord,
  submitWord,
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
        await finishPlay(user, id);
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
