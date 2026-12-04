import { NextRequest, NextResponse } from 'next/server';

import { getEphemeralSticker } from '@/lib/social/ephemeral-stickers';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await getEphemeralSticker(id);
  if (!result) {
    return new NextResponse('Sticker faded after the match', {
      status: 404,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }

  return new NextResponse(new Uint8Array(result.bytes), {
    status: 200,
    headers: {
      'Content-Type': result.mime,
      'Content-Length': String(result.bytes.length),
      'Cache-Control': 'private, max-age=1800',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
