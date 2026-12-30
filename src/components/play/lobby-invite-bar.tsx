'use client';

import { useState } from 'react';
import { Check, Copy, Globe, Lock, Send } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { sendGameInviteAction } from '@/lib/actions/notifications';
import { socialPost } from '@/lib/social-client';
import { isGuestProfile } from '@/types/user';
import type { BotLevel } from '@/lib/play/modes';
import { cn } from '@/lib/utils';

import { MultiFriendPicker, type PickedFriend } from './friend-picker';
import type { InviteTarget } from './invite-friend-button';
import { LobbyBotSwitch } from './lobby-bot-switch';

export function LobbyInviteBar({
  code,
  url,
  isPrivate,
  inviteTarget,
  canToggleVisibility = false,
  onToggleVisibility,
  initialInvitedUids = [],
  onPlayBot,
  onPlaySolo,
  botSettled = false,
  compact = false,
  className,
}: {
  /** Short lobby code (or passcode for private classic lobbies). */
  code: string;
  /** Full shareable link to copy. */
  url: string;
  /** Whether the lobby is private / invite-only or public / open. */
  isPrivate: boolean;
  /** Optional target enabling inline multi-select friend invites directly inside the card. */
  inviteTarget?: InviteTarget;
  /** True when the viewer is the host and can toggle Private ↔ Public. */
  canToggleVisibility?: boolean;
  /** Callback to switch between private and public. */
  onToggleVisibility?: (nextPublic: boolean) => Promise<unknown> | void;
  /** Friend UIDs already invited to this table. */
  initialInvitedUids?: string[];
  /** Optional fallback allowing a solo host in an open lobby to close it and start vs a bot. */
  onPlayBot?: (bot: BotLevel) => Promise<unknown>;
  /** Optional fallback allowing a solo host in an open lobby to close it and play Solo right away. */
  onPlaySolo?: () => Promise<unknown> | void;
  /** True when the host already finished their run and converting immediately scores vs the bot. */
  botSettled?: boolean;
  /** Compact strip mode (hides the inline friend avatar row). */
  compact?: boolean;
  className?: string;
}) {
  const { profile, user, userId } = useFirebase();
  const { playSound } = useSound();
  const { toast } = useToast();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [selected, setSelected] = useState<PickedFriend[]>([]);
  const [sentUids, setSentUids] = useState<string[]>(initialInvitedUids);
  const [sending, setSending] = useState(false);
  const [togglingVis, setTogglingVis] = useState(false);
  const [visOverride, setVisOverride] = useState<{ nextPrivate: boolean; base: boolean } | null>(null);
  const effectivePrivate = visOverride && visOverride.base === isPrivate ? visOverride.nextPrivate : isPrivate;

  const guest = profile ? isGuestProfile(profile) : false;
  const showInlineFriends = Boolean(inviteTarget && !compact && userId && !guest);
  const mergedSentUids = Array.from(new Set([...initialInvitedUids, ...sentUids]));

  const copyText = async (text: string, onDone: () => void) => {
    playSound('pop_tap');
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        onDone();
        return;
      }
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      try {
        if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
      } finally {
        el.remove();
      }
      onDone();
    } catch {
      toast({ variant: 'destructive', title: 'Couldn’t copy. Check clipboard permissions and try again.' });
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

  const handleToggleFriend = (f: PickedFriend) => {
    if (sending) return;
    if (selected.length >= 12 && !selected.some((x) => x.uid === f.uid)) {
      toast({ title: 'Send these 12 invites before adding more.' });
      return;
    }
    setSelected((prev) => (prev.some((x) => x.uid === f.uid) ? prev.filter((x) => x.uid !== f.uid) : [...prev, f]));
  };

  const handleSendInvites = async () => {
    if (!inviteTarget || !selected.length || sending) return;
    setSending(true);
    playSound('ready');
    const batch = [...selected];
    try {
      if (inviteTarget.kind === 'play') {
        await socialPost(`/api/play/${encodeURIComponent(inviteTarget.playId)}`, {
          action: 'invite',
          friendIds: batch.map((b) => b.uid),
        });
        void Promise.all(
          batch.map((f) =>
            socialPost<{ chat?: { chatId?: string } }>('/api/chats/open', {
              context: 'friend',
              userId: f.uid,
            })
              .then((r) =>
                r.chat?.chatId
                  ? socialPost('/api/chats/message', {
                      chatId: r.chat.chatId,
                      text: `${inviteTarget.gameTitle}: ${inviteTarget.url}`,
                    })
                  : null
              )
              .catch(() => undefined)
          )
        );
      } else {
        const token = user ? await user.getIdToken() : '';
        if (!token) throw new Error('Sign in again to invite friends');
        await Promise.all(
          batch.map(async (f) => {
            await sendGameInviteAction(f.uid, inviteTarget.lobbyId, inviteTarget.passcode ?? null, token);
            void socialPost<{ chat?: { chatId?: string } }>('/api/chats/open', {
              context: 'friend',
              userId: f.uid,
            })
              .then((r) =>
                r.chat?.chatId
                  ? socialPost('/api/chats/message', {
                      chatId: r.chat.chatId,
                      text: `Join my WordMates table: ${inviteTarget.url}`,
                    })
                  : null
              )
              .catch(() => undefined);
          })
        );
      }

      setSentUids((prev) => Array.from(new Set([...prev, ...batch.map((b) => b.uid)])));
      setSelected([]);
      toast({
        title: batch.length === 1 ? `Invite sent to ${batch[0].name}` : `Invited ${batch.length} friends!`,
      });
    } catch (e) {
      toast({
        variant: 'destructive',
        title: e instanceof Error ? e.message : 'Couldn’t send invites',
      });
    } finally {
      setSending(false);
    }
  };

  const handleToggleVis = async () => {
    if (!onToggleVisibility || togglingVis) return;
    const nextPrivate = !effectivePrivate;
    setVisOverride({ nextPrivate, base: isPrivate });
    setTogglingVis(true);
    playSound('click_pallo');
    try {
      await onToggleVisibility(!nextPrivate);
    } catch (e) {
      setVisOverride(null);
      toast({ variant: 'destructive', title: e instanceof Error ? e.message : 'Couldn’t change visibility' });
    } finally {
      setTogglingVis(false);
    }
  };

  const inviteLabel = sending ? 'Sending…' : selected.length === 1 ? `Invite ${selected[0].name}` : `Invite ${selected.length} friends`;

  return (
    <div
      className={cn(
        'min-w-0 max-w-full overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print-sm',
        className
      )}
    >
      {/* Top control strip: Privacy toggle · Room code · Copy link in one unified pill */}
      <div className="px-2.5 pb-2 pt-2.5 [@media(max-height:690px)]:py-1.5">
        <div className="flex min-w-0 items-center gap-1 rounded-full border-2 border-ink bg-paper p-0.5 shadow-print-sm">
          {canToggleVisibility && onToggleVisibility ? (
            <button
              type="button"
              onClick={() => void handleToggleVis()}
              aria-pressed={!effectivePrivate}
              title={effectivePrivate ? 'Switch to Public lobby' : 'Switch to Private lobby'}
              className={cn(
                'inline-flex h-9 shrink-0 [@media(max-width:360px)]:px-1.5 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-[0.65rem] font-black uppercase tracking-wide transition-colors active:scale-95',
                effectivePrivate
                  ? 'border-tomato bg-tomato/15 text-ink hover:bg-tomato/25'
                  : 'border-kelly bg-kelly/15 text-ink hover:bg-kelly/25'
              )}
            >
              {effectivePrivate ? <Lock className="h-3 w-3 shrink-0" strokeWidth={2.75} /> : <Globe className="h-3 w-3 shrink-0" strokeWidth={2.75} />}
              <span>{effectivePrivate ? 'Private' : 'Public'}</span>
            </button>
          ) : (
            <span
              className={cn(
                'inline-flex h-9 shrink-0 [@media(max-width:360px)]:px-1.5 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-[0.65rem] font-black uppercase tracking-wide',
                effectivePrivate
                  ? 'border-tomato/60 bg-tomato/15 text-ink'
                  : 'border-kelly/60 bg-kelly/15 text-ink'
              )}
            >
              {effectivePrivate ? <Lock className="h-3 w-3 shrink-0" strokeWidth={2.75} /> : <Globe className="h-3 w-3 shrink-0" strokeWidth={2.75} />}
              <span>{effectivePrivate ? 'Private' : 'Public'}</span>
            </span>
          )}

          <button
            type="button"
            onClick={handleCopyCode}
            title="Copy lobby code"
            className="inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-1.5 font-mono text-xs font-black tracking-[0.14em] text-ink transition-colors hover:bg-paper-sunk active:scale-[0.98] sm:text-[0.82rem]"
          >
            <span className="truncate">{code}</span>
            {copiedCode && <Check className="h-3.5 w-3.5 shrink-0 text-kelly" strokeWidth={3} />}
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className={cn(
              'inline-flex h-9 shrink-0 [@media(max-width:360px)]:px-1.5 items-center gap-1.5 rounded-full border-[1.5px] border-ink px-2.5 text-[0.72rem] font-black transition-transform active:translate-y-px',
              copiedLink ? 'bg-kelly text-on-kelly' : 'bg-cobalt text-on-cobalt hover:brightness-105'
            )}
          >
            {copiedLink ? <Check className="h-3 w-3 shrink-0" strokeWidth={3} /> : <Copy className="h-3 w-3 shrink-0" />}
            <span>{copiedLink ? 'Copied' : 'Copy link'}</span>
          </button>
        </div>
      </div>

      {inviteTarget?.kind === 'play' && canToggleVisibility && (
        <p className="px-3 pb-1.5 text-center text-[0.68rem] font-semibold leading-tight text-ink-soft">
          {effectivePrivate && mergedSentUids.length ? 'Only invited friends can take this seat.' :
            effectivePrivate ? 'Link access ends when you invite a friend.' : 'Anyone with the link can join.'}
        </p>
      )}

      {/* Inline multi-select friend invite strip (send button reveals on selection so zero dead height!) */}
      {showInlineFriends && (
        <div className="border-t-2 border-dashed border-ink/15 bg-paper/60 px-2.5 py-2 [@media(max-height:690px)]:py-0.5">
          <MultiFriendPicker
            selected={selected}
            sentUids={mergedSentUids}
            onToggle={handleToggleFriend}
            accent="pink"
            inviteAction={selected.length > 0 ? (
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleSendInvites()}
                className="btn-press h-8 min-w-0 bg-pink px-3 text-xs font-black text-on-pink [--press:2px]"
              >
                <Send className="h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 truncate">{inviteLabel}</span>
              </button>
            ) : null}
          />
        </div>
      )}

      {(onPlayBot || onPlaySolo) && (
        <LobbyBotSwitch onConfirm={onPlayBot} onSolo={onPlaySolo} variant="embedded" settled={botSettled} />
      )}
    </div>
  );
}
