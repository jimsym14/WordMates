'use client';

import { useState } from 'react';
import { Check, Copy, Globe, Lock } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

import { InviteFriendButton, type InviteTarget } from './invite-friend-button';

export function LobbyInviteBar({
  code,
  url,
  isPrivate,
  inviteTarget,
  className,
}: {
  /** Short lobby code (or passcode for private classic lobbies). */
  code: string;
  /** Full shareable link to copy. */
  url: string;
  /** Whether the lobby is private / invite-only or public / open. */
  isPrivate: boolean;
  /** Optional target enabling an inline "Invite friend" button beside Copy link. */
  inviteTarget?: InviteTarget;
  className?: string;
}) {
  const { playSound } = useSound();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const displayCode = code.length > 8 ? code.slice(0, 6).toUpperCase() : code.toUpperCase();

  const copyText = async (text: string, onDone: () => void) => {
    playSound('pop_tap');
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        onDone();
        return;
      }
      // Fallback for restricted contexts
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      onDone();
    } catch {
      /* clipboard blocked */
    }
  };

  const handleCopyLink = () =>
    void copyText(url, () => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    });

  const handleCopyCode = () =>
    void copyText(code, () => {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    });

  return (
    <div
      className={cn(
        'flex min-w-0 max-w-full flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-card px-3 py-2 shadow-print-sm',
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded-md border-2 px-1.5 py-0.5 text-[0.7rem] font-extrabold uppercase tracking-wide',
            isPrivate
              ? 'border-tomato/60 bg-tomato/15 text-tomato'
              : 'border-kelly/60 bg-kelly/15 text-kelly'
          )}
        >
          {isPrivate ? <Lock className="h-3 w-3" strokeWidth={2.75} /> : <Globe className="h-3 w-3" strokeWidth={2.75} />}
          {isPrivate ? 'Private' : 'Public'}
        </span>

        <button
          type="button"
          onClick={handleCopyCode}
          title="Copy lobby code"
          className="inline-flex min-w-0 items-center gap-1 rounded-md border border-dashed border-ink/40 bg-paper-sunk px-2 py-0.5 font-mono text-xs font-extrabold tracking-widest text-ink transition-colors hover:border-ink"
        >
          <span className="truncate">{displayCode}</span>
          {copiedCode && <Check className="h-3 w-3 shrink-0 text-kelly" strokeWidth={3} />}
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {inviteTarget && <InviteFriendButton target={inviteTarget} compact />}
        <button
          type="button"
          onClick={handleCopyLink}
          className="btn-press h-8 shrink-0 bg-cobalt px-2.5 text-xs font-bold text-on-cobalt [--press:2px]"
        >
          {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copiedLink ? 'Copied' : 'Copy link'}
        </button>
      </div>
    </div>
  );
}
