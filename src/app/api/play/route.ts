import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { createPlay } from '@/lib/play/server';
import { isWordGameId, type BotLevel, type PlayStyle } from '@/lib/play/modes';

export const dynamic = 'force-dynamic';

const STYLES: PlayStyle[] = ['solo', 'bot', 'pvp', 'coop'];
const BOTS: BotLevel[] = ['easy', 'steady', 'sharp'];

/** Start a Rack, Trail, Splice or Twenty-One game. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (!isWordGameId(body.game)) throw new ApiError(400, 'Unknown game');
    const style = STYLES.includes(body.style as PlayStyle) ? (body.style as PlayStyle) : 'solo';
    const bot = BOTS.includes(body.bot as BotLevel) ? (body.bot as BotLevel) : undefined;
    const invitee = typeof body.invitee === 'string' && body.invitee ? body.invitee : null;
    const id = await createPlay(user, {
      game: body.game,
      style,
      bot,
      invitee,
      wordForThem: typeof body.wordForThem === 'string' ? body.wordForThem : null,
      variant: body.variant === 'open' ? 'open' : 'letters',
    });
    return NextResponse.json({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
