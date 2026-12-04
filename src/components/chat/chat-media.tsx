'use client';

import { useEffect, useState } from 'react';

import type { ChatMediaPayload, ChatMessageReplyPayload } from '@/types/chat';
import { cn } from '@/lib/utils';

export const STICKER_DELETED_EVENT = 'wm:sticker-deleted';
export const STICKER_SAVED_EVENT = 'wm:sticker-saved';

/**
 * Cute, non-aggressive Riso-print placeholder shown when a user removes a
 * saved sticker from their sheet or a match-only sticker fades after the game.
 */
export function UnavailableSticker({
  ephemeral,
  className,
}: {
  ephemeral?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative flex w-[132px] -rotate-1 select-none flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-ink/35 bg-paper-sunk/75 px-3 py-3.5 text-center',
        className
      )}
      role="img"
      aria-label={ephemeral ? 'Match sticker faded away' : 'Sticker removed'}
    >
      {/* Tiny peeled-back corner fold */}
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-0 top-0 h-6 w-6 text-ink/30"
      >
        <path d="M0 0 L24 0 L24 24 Z" className="fill-paper" />
        <path
          d="M0 0 L0 16 Q0 24 8 24 L24 24 Z"
          className="fill-card stroke-current"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>

      {/* Cute sleepy sticker silhouette */}
      <svg
        aria-hidden
        viewBox="0 0 64 52"
        className="mb-1.5 h-11 w-14 text-ink-soft/80"
        fill="none"
      >
        {/* Little floating sparkle */}
        <path
          d="M52 8 L53.3 11.4 L56.8 12.6 L53.3 13.8 L52 17.2 L50.7 13.8 L47.2 12.6 L50.7 11.4 Z"
          className="fill-sun stroke-ink/40"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Soft rounded cloud/sticker body */}
        <rect
          x="10"
          y="10"
          width="38"
          height="34"
          rx="12"
          className="fill-card stroke-current"
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />
        {/* Gentle closed smiling eyes */}
        <path
          d="M19 26 Q22 23 25 26"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M33 26 Q36 23 39 26"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Tiny blush dots */}
        <circle cx="18" cy="30" r="2" className="fill-pink/45" />
        <circle cx="40" cy="30" r="2" className="fill-pink/45" />
        {/* Soft little smile */}
        <path
          d="M26.5 31 Q29 33.5 31.5 31"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      <span className="font-display text-xs font-bold leading-tight text-ink-soft">
        {ephemeral ? 'faded away' : 'peeled away'}
      </span>
      <span className="mt-0.5 text-[0.65rem] leading-tight text-ink-soft/75">
        {ephemeral ? 'match sticker' : 'sticker removed'}
      </span>
    </div>
  );
}

export function ChatMediaBubble({
  media,
  caption,
  mine,
  pending,
  failed,
  replyTo,
  nameOf,
  onJumpTo,
}: {
  media: ChatMediaPayload;
  caption?: string;
  mine: boolean;
  pending?: boolean;
  failed?: boolean;
  replyTo?: ChatMessageReplyPayload | null;
  nameOf: (id: string | null | undefined) => string;
  onJumpTo: (id?: string) => void;
}) {
  const [errored, setErrored] = useState(false);

  // Immediately flip to the cute placeholder if the user peels off this sticker in the tray.
  useEffect(() => {
    if (media.kind !== 'sticker' || media.ephemeral) return;
    const onDeleted = (event: Event) => {
      const detail = (event as CustomEvent<{ stickerId?: string }>).detail;
      if (detail?.stickerId === media.stickerId) {
        setErrored(true);
      }
    };
    window.addEventListener(STICKER_DELETED_EVENT, onDeleted);
    return () => window.removeEventListener(STICKER_DELETED_EVENT, onDeleted);
  }, [media]);

  const replyPill = replyTo ? (
    <button
      type="button"
      onClick={() => onJumpTo(replyTo.id)}
      className={cn(
        'mb-1.5 block max-w-[230px] truncate rounded-lg border-l-[3px] px-2.5 py-1 text-left text-xs',
        mine
          ? 'border-cobalt bg-card/90 text-ink shadow-print-sm'
          : 'border-ink/50 bg-card/90 text-ink shadow-print-sm'
      )}
    >
      <span className="font-bold">{nameOf(replyTo.senderId)}</span> {replyTo.text}
    </button>
  ) : null;

  if (media.kind === 'sticker') {
    const ratio = media.width > 0 && media.height > 0 ? media.width / media.height : 1;
    const displayW = ratio >= 1 ? 140 : Math.max(88, Math.round(140 * ratio));
    const displayH = ratio >= 1 ? Math.max(88, Math.round(140 / ratio)) : 140;

    return (
      <div
        className={cn(
          'flex flex-col',
          mine ? 'items-end' : 'items-start',
          pending && 'opacity-65',
          failed && 'ring-2 ring-tomato rounded-2xl p-1'
        )}
      >
        {replyPill}
        {errored ? (
          <UnavailableSticker ephemeral={media.ephemeral} />
        ) : (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={media.url}
              alt={media.ephemeral ? 'Match sticker' : 'Sticker'}
              width={displayW}
              height={displayH}
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setErrored(true)}
              style={{ width: displayW, height: displayH }}
              className="block object-contain drop-shadow-[0_2px_0_var(--shadow-ink)]"
            />
          </div>
        )}
        {caption && (
          <div
            className={cn(
              'mt-1 whitespace-pre-wrap break-words rounded-2xl px-3 py-1.5 text-sm leading-snug',
              mine ? 'bg-cobalt text-on-cobalt' : 'border-2 border-ink bg-card'
            )}
          >
            {caption}
          </div>
        )}
        {failed && <span className="mt-1 text-xs text-tomato">Not sent</span>}
      </div>
    );
  }

  // GIF message
  const ratio = media.width > 0 && media.height > 0 ? media.width / media.height : 4 / 3;
  const clampedRatio = Math.max(0.65, Math.min(2.1, ratio));

  return (
    <div
      className={cn(
        'flex flex-col',
        mine ? 'items-end' : 'items-start',
        pending && 'opacity-65'
      )}
    >
      {replyPill}
      <div
        className={cn(
          'relative w-[228px] max-w-full overflow-hidden rounded-2xl border-2 border-ink bg-paper-sunk shadow-print-sm sm:w-[252px]',
          failed && 'border-tomato'
        )}
      >
        {errored ? (
          <div className="flex aspect-[4/3] flex-col items-center justify-center gap-1 p-4 text-center text-xs text-ink-soft">
            <span className="font-display font-bold">GIF unavailable</span>
            <span className="opacity-75">Couldn&apos;t load from GIPHY</span>
          </div>
        ) : (
          <div className="relative w-full" style={{ aspectRatio: String(clampedRatio) }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={media.url}
              alt={media.alt || 'GIF'}
              width={media.width}
              height={media.height}
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setErrored(true)}
              className="h-full w-full object-cover"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-1.5 left-1.5 rounded border border-ink bg-paper/90 px-1.5 py-0.5 font-display text-[0.6rem] font-black tracking-wide text-ink"
            >
              GIF
            </span>
          </div>
        )}
        {caption && (
          <div
            className={cn(
              'border-t-2 border-ink px-3 py-1.5 text-sm leading-snug',
              mine ? 'bg-cobalt text-on-cobalt' : 'bg-card text-ink'
            )}
          >
            {caption}
          </div>
        )}
      </div>
      {failed && <span className="mt-1 text-xs text-tomato">Not sent</span>}
    </div>
  );
}
