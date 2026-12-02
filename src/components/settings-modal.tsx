'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Globe, Handshake, Link2, Swords, Trophy, User, UserPlus } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SettingsSegmentedControl } from '@/components/settings-segmented-control';
import { FriendPicker, type PickedFriend } from '@/components/play/friend-picker';
import { howToSteps } from '@/components/play/how-to';
import { ACCENT, ClockPicker, LetterCountPicker, ModeHeader, ModeInfoPanel, OptionCard, type Accent } from '@/components/play/mode-kit';
import { createGame } from '@/lib/actions/game';
import { rememberLobbyPasscode } from '@/lib/lobby-passcode';
import { sendGameInviteAction } from '@/lib/actions/notifications';
import { socialPost } from '@/lib/social-client';
import { useToast } from '@/hooks/use-toast';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { isGuestProfile } from '@/types/user';
import { cn, NO_AUTOFILL } from '@/lib/utils';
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
  { id: 'friend', Icon: UserPlus, title: 'A friend', body: 'They get a ping' },
  { id: 'code', Icon: Link2, title: 'Link or code', body: 'Send it anywhere' },
  { id: 'public', Icon: Globe, title: 'Public', body: 'Anyone can sit' },
];

const MODES: { id: Mode; Icon: typeof Swords; title: string; body: string }[] = [
  { id: 'pvp', Icon: Swords, title: 'Versus', body: 'First to solve' },
  { id: 'co-op', Icon: Handshake, title: 'Co-op', body: 'Solve together' },
  { id: 'ranked', Icon: Trophy, title: 'Ranked', body: 'Moves ratings' },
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
  const [info, setInfo] = useState(false);
  const accent: Accent = solo ? 'pink' : 'cobalt';

  useEffect(() => {
    if (!isOpen) return;
    setInfo(false);
    // No sound here: whatever opened the modal already played its tap.
    const preset = inviteFriendId ? { uid: inviteFriendId, name: inviteFriendUsername ?? 'your friend' } : null;
    setFriend(preset);
    setAccess(preset ? 'friend' : guest ? 'code' : 'friend');
    setCode(prefilledPasscode || makeCode());
    setMode('pvp');
    setWordLength(5);
    setRounds(1);
    setMatchTime('unlimited');
    setTurnTime('unlimited');
  }, [isOpen, inviteFriendId, inviteFriendUsername, prefilledPasscode, guest]);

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
      <DialogContent className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden p-0 [&>button:last-child]:z-20 [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          accent={accent}
          icon={solo ? <User className="h-6 w-6" /> : <Swords className="h-6 w-6" />}
          title={solo ? 'Solo' : 'Multiplayer'}
          blurb={solo ? 'Find the word in six tries' : 'Same word, around one table'}
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
        />

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {!solo && (
            <section className="space-y-2">
              <p className={label}>Who’s playing</p>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="How people join">
                {ACCESS.map(({ id, Icon, title, body }) => {
                  const on = access === id;
                  const off = guest && id === 'friend';
                  return (
                    <OptionCard
                      key={id}
                      on={on}
                      disabled={off}
                      accent={accent}
                      icon={<Icon className="h-4 w-4" />}
                      title={title}
                      body={off ? 'Needs an account' : body}
                      onClick={() => {
                        if (on) return;
                        playSound('click_pallo');
                        setAccess(id);
                      }}
                    />
                  );
                })}
              </div>
              {access === 'friend' && (
                <div className="animate-press-in pt-1">
                  <FriendPicker value={friend} onChange={setFriend} disabled={guest} accent={accent} />
                </div>
              )}
              {access === 'code' && (
                <label className="flex items-center gap-2 pt-1 animate-press-in">
                  <span className="text-sm font-semibold">Table code</span>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))}
                    className="h-12 min-w-0 flex-1 rounded-lg border-2 border-ink bg-card px-3 text-center font-display text-xl font-bold tracking-[0.3em]"
                    aria-label="Lobby code"
                    {...NO_AUTOFILL}
                    autoCapitalize="characters"
                    name="wm-lobby-code"
                  />
                </label>
              )}
            </section>
          )}

          {!solo && (
            <section className="space-y-2">
              <p className={label}>Mode</p>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Mode">
                {MODES.map(({ id, Icon, title, body }) => {
                  const on = mode === id;
                  return (
                    <OptionCard
                      key={id}
                      on={on}
                      accent={accent}
                      icon={<Icon className="h-4 w-4" />}
                      title={title}
                      body={body}
                      onClick={() => {
                        if (on) return;
                        playSound('click_pallo');
                        setMode(id);
                      }}
                    />
                  );
                })}
              </div>
            </section>
          )}

          <section className="space-y-2">
            <p className={label}>Word length</p>
            <LetterCountPicker value={wordLength} onChange={setWordLength} accent={accent} />
          </section>

          {!solo && mode !== 'co-op' && (
            <section className="space-y-2">
              <p className={label}>Rounds</p>
              <SettingsSegmentedControl
                aria-label="Rounds"
                accent={accent}
                value={rounds}
                onChange={setRounds}
                options={[1, 3, 5].map((n) => ({ value: n, label: n === 1 ? 'One' : `Best of ${n}` }))}
              />
            </section>
          )}

          <section className="space-y-2">
            <p className={label}>Round clock</p>
            <ClockPicker
              label="Round clock"
              accent={accent}
              value={matchTime}
              onChange={setMatchTime}
              options={[
                { value: 'unlimited', label: 'Off', fraction: null },
                { value: '3', label: '3 min', fraction: 0.6 },
                { value: '5', label: '5 min', fraction: 1 },
              ]}
            />
          </section>
          {!solo && (
            <section className="space-y-2">
              <p className={label}>Time per turn</p>
              <ClockPicker
                label="Time per turn"
                accent={accent}
                value={turnTime}
                onChange={setTurnTime}
                options={[
                  { value: 'unlimited', label: 'Off', fraction: null },
                  { value: '30', label: '30s', fraction: 0.5 },
                  { value: '60', label: '60s', fraction: 1 },
                ]}
              />
            </section>
          )}
        </div>

        <div className="shrink-0 border-t-2 border-ink px-5 py-4 pb-safe">
          <button
            type="button"
            onClick={() => void start()}
            disabled={!ready || busy}
            className={cn('btn-press h-12 w-full text-base [--press:4px]', ACCENT[accent].bg, ACCENT[accent].on)}
          >
            {cta}
          </button>
        </div>
        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent={accent} title={solo ? 'Solo' : 'Multiplayer'} steps={howToSteps(solo ? 'solo' : 'multiplayer')} />
      </DialogContent>
    </Dialog>
  );
}
