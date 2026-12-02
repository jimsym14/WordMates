import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { answerOpen, askOpen, askQuestion, finishPlay, joinPlay, readPlay, rematch, startPlay, submitWord } from '@/lib/play/server';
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

/** One endpoint for every move: join, start, word, ask, question, answer, finish, rematch. */
export async function POST(request: NextRequest, { params }: Ctx) {
  try {
    const user = await requireRequestUser(request);
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const wordForThem = typeof body.wordForThem === 'string' ? body.wordForThem : null;
    switch (body.action) {
      case 'join':
        await joinPlay(user, id, wordForThem);
        break;
      case 'start':
        await startPlay(user, id);
        break;
      case 'word':
        return NextResponse.json(await submitWord(user, id, String(body.word ?? '')));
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
