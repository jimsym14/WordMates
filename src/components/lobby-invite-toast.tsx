'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Handshake, Swords, X } from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';

import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { NOTIFICATIONS_COLLECTION } from '@/lib/social/constants';
import { markNotificationReadAction } from '@/lib/actions/notifications';
import { WORD_GAME_BY_ID, type WordGameId } from '@/lib/play/modes';
import type { NotificationItem } from '@/types/social';

const str = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null);

/**
 * A telegram that drops in from the top when a friend invites you to a table.
 * Accept goes straight to the lobby (passcode included); dismiss marks it read.
 */
export function LobbyInviteToast() {
  const { user, db } = useFirebase();
  const router = useRouter();
  const { playSound, triggerHaptic } = useSound();
  const [invite, setInvite] = useState<NotificationItem | null>(null);
  const [busy, setBusy] = useState(false);
  const lastSeenId = useRef<string | null>(null);

  useEffect(() => {
    if (!user || !db) return;
    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      where('userId', '==', user.uid),
      where('type', '==', 'game-invite'),
      where('read', '==', false),
      orderBy('createdAt', 'desc'),
      limit(1)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          setInvite(null);
          return;
        }
        const doc = snapshot.docs[0];
        const data = doc.data();
        setInvite({
          id: doc.id,
          type: 'game-invite',
          payload: data.payload,
          createdAt: data.createdAt?.toDate?.().toISOString(),
          read: false,
        });
      },
      () => setInvite(null)
    );
  }, [user, db]);

  // Announce each new invite once.
  useEffect(() => {
    if (!invite || invite.id === lastSeenId.current) return;
    lastSeenId.current = invite.id;
    playSound('notif_default');
    triggerHaptic('medium');
  }, [invite, playSound, triggerHaptic]);

  const settle = async (accept: boolean) => {
    if (!invite || !user || busy) return;
    setBusy(true);
    const current = invite;
    setInvite(null);
    playSound(accept ? 'ready' : 'cancel');
    try {
      const authToken = await user.getIdToken();
      void markNotificationReadAction(current.id, authToken).catch(() => {});
    } finally {
      setBusy(false);
    }
    if (!accept) return;
    const playId = str(current.payload?.playId);
    if (playId) {
      router.push(`/play/${playId}`);
      return;
    }
    const lobbyId = str(current.payload?.lobbyId);
    if (!lobbyId) return;
    const passcode = str(current.payload?.passcode);
    router.push(passcode ? `/lobby/${lobbyId}?passcode=${encodeURIComponent(passcode)}` : `/lobby/${lobbyId}`);
  };

  if (!invite) return null;

  const from = str(invite.payload?.fromDisplayName) ?? 'A friend';
  const playGame = str(invite.payload?.game);
  const gameName = playGame ? WORD_GAME_BY_ID.get(playGame as WordGameId)?.name ?? null : null;
  const coop = str(invite.payload?.multiplayerMode) === 'co-op' || str(invite.payload?.style) === 'coop';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex justify-center px-3 pt-safe">
      <div role="alert" className="sheet sheet-cobalt pointer-events-auto mt-3 w-full max-w-sm animate-stamp-in p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md border-2 border-ink bg-cobalt text-on-cobalt">
            {coop ? <Handshake className="h-5 w-5" /> : <Swords className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="kicker text-sm text-cobalt">Invite</p>
            <p className="font-display text-lg font-bold leading-snug">
              {gameName
                ? coop
                  ? `${from} wants a partner for ${gameName}.`
                  : `${from} challenges you to ${gameName}.`
                : `${from} saved you a seat${coop ? ' at a co-op table' : ''}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void settle(false)}
            className="-mr-1 -mt-1 grid h-8 w-8 place-items-center rounded-md hover:bg-ink/[0.06]"
            aria-label="Dismiss invite"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void settle(false)} className="btn-press h-10 bg-card text-sm [--press:3px]">
            Not now
          </button>
          <button type="button" onClick={() => void settle(true)} className="btn-press h-10 bg-pink text-sm text-on-pink [--press:3px]">
            {gameName ? 'Play' : 'Join the table'}
          </button>
        </div>
      </div>
    </div>
  );
}
