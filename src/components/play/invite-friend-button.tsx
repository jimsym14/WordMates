'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Send, UserPlus } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { sendGameInviteAction } from '@/lib/actions/notifications';
import { socialPost } from '@/lib/social-client';
import { isGuestProfile } from '@/types/user';
import { cn } from '@/lib/utils';

import { MultiFriendPicker, type PickedFriend } from './friend-picker';

export type InviteTarget =
  | { kind: 'play'; playId: string; gameTitle: string; url: string }
  | { kind: 'classic'; lobbyId: string; passcode?: string | null; url: string };

/**
 * Reusable "Invite friends" button + multi-select dialog fallback for compact strips.
 */
export function InviteFriendButton({
  target,
  compact = false,
  className,
}: {
  target: InviteTarget;
  compact?: boolean;
  className?: string;
}) {
  const { profile, user, userId } = useFirebase();
  const { playSound } = useSound();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<PickedFriend[]>([]);
  const [busy, setBusy] = useState(false);
  const [invitedUids, setInvitedUids] = useState<string[]>([]);

  const guest = profile ? isGuestProfile(profile) : false;
  if (!userId || guest) return null;

  const toggleFriend = (f: PickedFriend) => {
    setSelected((prev) => (prev.some((x) => x.uid === f.uid) ? prev.filter((x) => x.uid !== f.uid) : [...prev, f]));
  };

  const sendInvite = async () => {
    if (!selected.length || busy) return;
    setBusy(true);
    playSound('ready');
    const batch = [...selected];
    try {
      if (target.kind === 'play') {
        await socialPost(`/api/play/${encodeURIComponent(target.playId)}`, {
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
                      text: `${target.gameTitle}: ${target.url}`,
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
            await sendGameInviteAction(f.uid, target.lobbyId, target.passcode ?? null, token);
            void socialPost<{ chat?: { chatId?: string } }>('/api/chats/open', {
              context: 'friend',
              userId: f.uid,
            })
              .then((r) =>
                r.chat?.chatId
                  ? socialPost('/api/chats/message', {
                      chatId: r.chat.chatId,
                      text: `Join my WordMates table: ${target.url}`,
                    })
                  : null
              )
              .catch(() => undefined);
          })
        );
      }
      setInvitedUids((prev) => Array.from(new Set([...prev, ...batch.map((b) => b.uid)])));
      setSelected([]);
      toast({ title: batch.length === 1 ? `Invite sent to ${batch[0].name}` : `Invited ${batch.length} friends!` });
    } catch (e) {
      toast({
        variant: 'destructive',
        title: e instanceof Error ? e.message : 'Couldn’t send invite',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          playSound('pop_tap');
          setOpen(true);
        }}
        className={cn(
          'btn-press shrink-0 bg-pink font-bold text-on-pink [--press:2px]',
          compact ? 'h-8 px-2 text-xs' : 'h-8 px-2.5 text-xs',
          className
        )}
      >
        <UserPlus className="h-3.5 w-3.5" />
        <span>{compact ? 'Invite' : 'Invite friends'}</span>
      </button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setSelected([]);
        }}
      >
        <DialogContent className="z-[85] w-[calc(100vw-1.5rem)] max-w-sm rounded-2xl p-5" overlayClassName="z-[85]">
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-2xl font-extrabold">Invite friends</DialogTitle>
            <DialogDescription className="text-sm text-ink-soft">
              Pick one or more — we’ll ping them in-app and drop the link in your chat.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 space-y-4">
            <MultiFriendPicker selected={selected} sentUids={invitedUids} onToggle={toggleFriend} accent="pink" />
            <button
              type="button"
              disabled={!selected.length || busy}
              onClick={() => void sendInvite()}
              className={cn(
                'btn-press h-11 w-full text-sm font-black [--press:3px]',
                selected.length > 0 ? 'bg-pink text-on-pink' : 'bg-paper-sunk text-ink-soft'
              )}
            >
              <Send className="h-4 w-4" />
              {busy
                ? 'Sending…'
                : selected.length === 0
                  ? 'Pick friends first'
                  : selected.length === 1
                    ? `Invite ${selected[0].name}`
                    : `Invite ${selected.length} friends`}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * Shared live status banner on 1v1 Ready screens: alerts the player the instant
 * their opponent starts playing (with a one-time sound + toast) or finishes.
 */
export function RivalStartedBanner({
  rivalName,
  rivalStarted,
  rivalFinished,
  className,
}: {
  rivalName?: string | null;
  rivalStarted: boolean;
  rivalFinished: boolean;
  className?: string;
}) {
  const { playSound } = useSound();
  const { toast } = useToast();
  const prevStartedRef = useRef(rivalStarted);

  useEffect(() => {
    if (rivalName && rivalStarted && !prevStartedRef.current && !rivalFinished) {
      playSound('ready');
      toast({
        title: `${rivalName} started playing!`,
        description: 'Tap Start to jump right in.',
      });
    }
    prevStartedRef.current = rivalStarted;
  }, [rivalName, rivalStarted, rivalFinished, playSound, toast]);

  if (!rivalName) return null;

  if (rivalFinished) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'flex items-center justify-center gap-2 rounded-xl border-2 border-ink bg-sun px-3 py-2 text-center text-xs font-extrabold text-on-sun shadow-print-sm animate-press-in',
          className
        )}
      >
        <span className="h-2 w-2 shrink-0 rounded-full bg-ink" aria-hidden />
        <span>{rivalName} finished — your turn to beat them!</span>
      </div>
    );
  }

  if (rivalStarted) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'flex items-center justify-center gap-2 rounded-xl border-2 border-ink bg-kelly px-3 py-2 text-center text-xs font-extrabold text-on-kelly shadow-print-sm animate-press-in',
          className
        )}
      >
        <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-paper" aria-hidden />
        <span>{rivalName} has started playing!</span>
      </div>
    );
  }

  return null;
}
