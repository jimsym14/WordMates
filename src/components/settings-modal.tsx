'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Globe, Handshake, Link2, Swords, Trophy, UserPlus } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SettingsSegmentedControl } from '@/components/settings-segmented-control';
import { FriendPicker, type PickedFriend } from '@/components/play/friend-picker';
import { createGame } from '@/lib/actions/game';
import { rememberLobbyPasscode } from '@/lib/lobby-passcode';
import { sendGameInviteAction } from '@/lib/actions/notifications';
import { socialPost } from '@/lib/social-client';
import { useToast } from '@/hooks/use-toast';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { isGuestProfile } from '@/types/user';
import { cn } from '@/lib/utils';
import type { GameType } from '@/types/game';

/**
 * Setup for the classic guessing grid.
 *  Solo: letters and clock.
 *  Multiplayer: first how people get in (invite a friend, share a link or code,
 *  or a public lobby), then the mode, then the rules.
 */

interface SettingsModalProps {
  isOpen: boolean;
  gameType: GameType | null;
  onClose: () => void;
  inviteFriendId?: string;
  inviteFriendUsername?: string;
  prefilledPasscode?: string;
}

type Access = 'friend' | 'code' | 'public';
type Mode = 'pvp' | 'co-op' | 'ranked';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** Short, unambiguous lobby code (no 0/O, 1/I). */
const makeCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

const ACCESS: { id: Access; Icon: typeof Globe; title: string; body: string }[] = [
  { id: 'friend', Icon: UserPlus, title: 'Invite a friend', body: 'Private table. They get a notification and a chat message.' },
  { id: 'code', Icon: Link2, title: 'Share a link or code', body: 'Private table. Send the link or code anywhere.' },
  { id: 'public', Icon: Globe, title: 'Public lobby', body: 'Listed in Open lobbies. Anyone can sit down.' },
];

const MODES: { id: Mode; Icon: typeof Swords; title: string; body: string }[] = [
  { id: 'pvp', Icon: Swords, title: 'Versus', body: 'Take turns; first to the word wins' },
  { id: 'co-op', Icon: Handshake, title: 'Co-op', body: 'One board, solved together' },
  { id: 'ranked', Icon: Trophy, title: 'Ranked', body: 'Versus for two; moves ratings' },
];

export function SettingsModal({ isOpen, gameType, onClose, inviteFriendId, inviteFriendUsername, prefilledPasscode }: SettingsModalProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { userId, user, profile } = useFirebase();
  const { playSound } = useSound();
  const guest = isGuestProfile(profile);
  const solo = gameType === 'solo';

  const [access, setAccess] = useState<Access>('friend');
  const [friend, setFriend] = useState<PickedFriend | null>(null);
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<Mode>('pvp');
  const [wordLength, setWordLength] = useState(5);
  const [rounds, setRounds] = useState(1);
  const [matchTime, setMatchTime] = useState<'unlimited' | '3' | '5'>('unlimited');
  const [turnTime, setTurnTime] = useState<'unlimited' | '30' | '60'>('unlimited');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    playSound('pop_tap');
    const preset = inviteFriendId ? { uid: inviteFriendId, name: inviteFriendUsername ?? 'your friend' } : null;
    setFriend(preset);
    setAccess(preset ? 'friend' : guest ? 'code' : 'friend');
    setCode(prefilledPasscode || makeCode());
    setMode('pvp');
    setWordLength(5);
    setRounds(1);
    setMatchTime('unlimited');
    setTurnTime('unlimited');
  }, [isOpen, inviteFriendId, inviteFriendUsername, prefilledPasscode, guest, playSound]);

  const isPrivate = !solo && access !== 'public';
  const ready = Boolean(userId) && (solo || access !== 'friend' || Boolean(friend)) && (!isPrivate || code.trim().length >= 3);

  const start = async () => {
    if (!userId || !ready) return;
    playSound('ready');
    setBusy(true);
    try {
      const passcode = isPrivate ? code.trim() : '';
      const multiplayerMode = mode === 'co-op' ? 'co-op' : 'pvp';
      const settings = {
        wordLength,
        matchTime,
        turnTime: solo ? 'unlimited' : turnTime,
        roundsSetting: !solo && multiplayerMode === 'pvp' ? rounds : 1,
        visibility: isPrivate ? 'private' : 'public',
        passcode,
        gameType,
        multiplayerMode: solo ? null : multiplayerMode,
        ranked: !solo && mode === 'ranked',
        creatorId: userId,
        creatorDisplayName: profile?.username ?? user?.displayName ?? 'Player',
      };
      const token = await user?.getIdToken?.();
      if (!token) throw new Error('Not signed in');
      const gameId = await createGame(settings, firebaseConfig, token);
      if (!gameId) throw new Error('Failed');
      if (passcode) rememberLobbyPasscode(gameId, passcode);

      if (!solo && access === 'friend' && friend) {
        const url = `${window.location.origin}/lobby/${gameId}?passcode=${encodeURIComponent(passcode)}`;
        try {
          await sendGameInviteAction(friend.uid, gameId, passcode, token);
          const chat = await socialPost<{ chat?: { chatId?: string } }>('/api/chats/open', { context: 'friend', userId: friend.uid });
          if (chat.chat?.chatId) await socialPost('/api/chats/message', { chatId: chat.chat.chatId, text: `Join my table: ${url}` });
          toast({ title: `Invite sent to ${friend.name}` });
        } catch {
          toast({ variant: 'destructive', title: 'Table ready, invite didn’t send', description: 'Share the link from the lobby.' });
        }
      }
      onClose();
      router.push(solo ? `/game/${gameId}` : `/lobby/${gameId}`);
    } catch {
      toast({ variant: 'destructive', title: 'Couldn’t set up the game', description: 'Try again.' });
    } finally {
      setBusy(false);
    }
  };

  const cta = !userId
    ? 'Connecting…'
    : busy
      ? 'Setting the type…'
      : solo
        ? 'Start'
        : access === 'friend'
          ? friend
            ? `Invite ${friend.name}`
            : 'Pick a friend'
          : access === 'code'
            ? 'Open private table'
            : 'Open public lobby';

  const label = 'text-[0.95rem] font-semibold';

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 space-y-0 px-5 pb-3 pt-5 text-left">
          <DialogTitle className="pr-10 font-display text-[2rem] font-extrabold leading-tight">{solo ? 'Solo' : 'Multiplayer'}</DialogTitle>
          <DialogDescription className="text-[0.95rem] text-ink-soft">{solo ? 'Find the word in six tries' : 'Classic grid with friends'}</DialogDescription>
        </DialogHeader>
        <div className={cn('mx-5 h-[3px]', solo ? 'bg-pink' : 'bg-cobalt')} />

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {!solo && (
            <section className="space-y-2">
              <p className={label}>How people join</p>
              <div className="space-y-2" role="radiogroup" aria-label="How people join">
                {ACCESS.map(({ id, Icon, title, body }) => {
                  const on = access === id;
                  const off = guest && id === 'friend';
                  return (
                    <div key={id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        disabled={off}
                        onClick={() => {
                          if (!on) playSound('click_pallo');
                          setAccess(id);
                        }}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-md border-2 border-ink p-3 text-left transition-[transform,background-color,box-shadow] duration-150 disabled:opacity-40',
                          on ? 'bg-ink text-paper shadow-[3px_3px_0_hsl(var(--cobalt))]' : 'bg-card hover:-translate-y-px'
                        )}
                      >
                        <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-md border-2', on ? 'border-paper/60' : 'border-ink')}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-display text-lg font-bold leading-tight">{title}</span>
                          <span className={cn('block text-[0.84rem] leading-snug', on ? 'opacity-80' : 'text-ink-soft')}>{off ? 'Make an account to add friends' : body}</span>
                        </span>
                      </button>
                      {on && id === 'friend' && (
                        <div className="mt-2 animate-press-in">
                          <FriendPicker value={friend} onChange={setFriend} disabled={guest} />
                        </div>
                      )}
                      {on && id === 'code' && (
                        <label className="mt-2 flex items-center gap-2 animate-press-in">
                          <span className="text-sm text-ink-soft">Code</span>
                          <input
                            value={code}
                            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))}
                            className="h-11 min-w-0 flex-1 rounded-md border-2 border-ink bg-card px-3 font-display text-xl font-bold tracking-[0.25em]"
                            aria-label="Lobby code"
                            autoCapitalize="characters"
                            autoComplete="off"
                            spellCheck={false}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {!solo && (
            <section className="space-y-2">
              <p className={label}>Mode</p>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Mode">
                {MODES.map(({ id, Icon, title, body }) => {
                  const on = mode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        if (!on) playSound('click_pallo');
                        setMode(id);
                      }}
                      className={cn(
                        'flex h-full flex-col items-start rounded-md border-2 border-ink p-2.5 text-left transition-[transform,background-color] duration-150',
                        on ? 'bg-cobalt text-on-cobalt shadow-print-sm' : 'bg-card hover:-translate-y-px'
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="mt-1 block font-display text-base font-bold leading-tight">{title}</span>
                      <span className={cn('block text-[0.74rem] leading-snug', on ? 'opacity-85' : 'text-ink-soft')}>{body}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="space-y-4">
            {!solo && <p className={label}>Rules</p>}
            <div className="space-y-2">
              <p className="text-sm text-ink-soft">Letters per word</p>
              <SettingsSegmentedControl
                aria-label="Letters per word"
                gameType={gameType}
                value={wordLength}
                onChange={setWordLength}
                options={[4, 5, 6].map((n) => ({ value: n, label: String(n) }))}
              />
            </div>
            {!solo && mode !== 'co-op' && (
              <div className="space-y-2">
                <p className="text-sm text-ink-soft">Rounds (best of)</p>
                <SettingsSegmentedControl aria-label="Rounds" gameType={gameType} value={rounds} onChange={setRounds} options={[1, 3, 5].map((n) => ({ value: n, label: String(n) }))} />
              </div>
            )}
            <div className={cn('grid gap-3', !solo && 'grid-cols-2')}>
              <div className="space-y-2">
                <p className="text-sm text-ink-soft">Round clock</p>
                <SettingsSegmentedControl
                  aria-label="Round clock"
                  gameType={gameType}
                  value={matchTime}
                  onChange={setMatchTime}
                  options={[
                    { value: 'unlimited', label: 'Off' },
                    { value: '3', label: '3m' },
                    { value: '5', label: '5m' },
                  ]}
                />
              </div>
              {!solo && (
                <div className="space-y-2">
                  <p className="text-sm text-ink-soft">Per turn</p>
                  <SettingsSegmentedControl
                    aria-label="Time per turn"
                    gameType={gameType}
                    value={turnTime}
                    onChange={setTurnTime}
                    options={[
                      { value: 'unlimited', label: 'Off' },
                      { value: '30', label: '30s' },
                      { value: '60', label: '60s' },
                    ]}
                  />
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="shrink-0 border-t-2 border-ink px-5 py-4 pb-safe">
          <button
            type="button"
            onClick={() => void start()}
            disabled={!ready || busy}
            className={cn('btn-press h-12 w-full text-base [--press:4px]', solo ? 'bg-pink text-on-pink' : 'bg-cobalt text-on-cobalt')}
          >
            {cta}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
