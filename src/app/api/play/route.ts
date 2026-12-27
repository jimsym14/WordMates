import { NextRequest, NextResponse } from 'next/server';

import { requireRequestUser } from '@/lib/social/auth';
import { ApiError, handleApiError } from '@/lib/social/errors';
import { createPlay } from '@/lib/play/server';
import { cleanSpeedSetup } from '@/lib/play/speed';
import { cleanImposterConfig } from '@/lib/play/imposter';
import { cleanTabooConfig } from '@/lib/play/taboo';
import { cleanFlagSetup } from '@/lib/play/geo';
import { cleanOutlineSetup } from '@/lib/play/outline';
import { cleanQuizSetup } from '@/lib/play/quiz';
import { cleanBombConfig } from '@/lib/play/bomb';
import { cleanWavelengthConfig } from '@/lib/play/wavelength';
import { cleanSpyConfig } from '@/lib/play/spymaster';
import { isWordGameId, type BotLevel, type CrosswordVariant, type PlayGameId, type PlayStyle } from '@/lib/play/modes';

export const dynamic = 'force-dynamic';

const STYLES: PlayStyle[] = ['solo', 'bot', 'pvp', 'coop', 'party'];
const BOTS: BotLevel[] = ['easy', 'steady', 'sharp'];

/** Start a Rack, Trail, Splice, Twenty-One, Crossword, Speed, or Imposter table. */
export async function POST(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const game: PlayGameId | null =
      body.game === 'speed'
        ? 'speed'
        : body.game === 'imposter'
          ? 'imposter'
          : body.game === 'taboo'
            ? 'taboo'
            : body.game === 'flags'
              ? 'flags'
              : body.game === 'outline'
                ? 'outline'
                : body.game === 'quiz'
                  ? 'quiz'
                  : body.game === 'bomb'
                    ? 'bomb'
                    : body.game === 'connections'
                      ? 'connections'
                      : body.game === 'wavelength'
                        ? 'wavelength'
                        : body.game === 'spymaster'
                          ? 'spymaster'
                          : isWordGameId(body.game)
                            ? body.game
                            : null;
    if (!game) throw new ApiError(400, 'Unknown game');
    const style = STYLES.includes(body.style as PlayStyle) ? (body.style as PlayStyle) : game === 'imposter' || game === 'taboo' ? 'party' : 'solo';
    const bot = BOTS.includes(body.bot as BotLevel) ? (body.bot as BotLevel) : undefined;
    const invitee = typeof body.invitee === 'string' && body.invitee ? body.invitee : null;
    const crosswordVariant: CrosswordVariant = body.crosswordVariant === 'cipher' ? 'cipher' : 'clues';
    const id = await createPlay(user, {
      game,
      style,
      bot,
      invitee,
      wordForThem: typeof body.wordForThem === 'string' ? body.wordForThem : null,
      variant: body.variant === 'open' ? 'open' : 'letters',
      crosswordVariant: game === 'crossword' ? crosswordVariant : undefined,
      imposterConfig: game === 'imposter' ? cleanImposterConfig(body.imposterConfig) : null,
      tabooConfig: game === 'taboo' ? cleanTabooConfig(body.tabooConfig) : null,
      flags: game === 'flags' ? cleanFlagSetup(body.flags) : null,
      outline: game === 'outline' ? cleanOutlineSetup(body.outline) : null,
      quiz: game === 'quiz' ? cleanQuizSetup(body.quiz) : null,
      bombConfig: game === 'bomb' ? cleanBombConfig(body.bombConfig) : null,
      connectionsPuzzleId: game === 'connections' && typeof body.connectionsPuzzleId === 'string' ? body.connectionsPuzzleId : null,
      wavelengthConfig: game === 'wavelength' ? cleanWavelengthConfig(body.wavelengthConfig) : null,
      spymasterConfig: game === 'spymaster' ? cleanSpyConfig(body.spymasterConfig) : null,
      passcode: typeof body.passcode === 'string' ? body.passcode : null,
      speed: game === 'speed' ? cleanSpeedSetup(body.speed) : null,
    });
    return NextResponse.json({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
