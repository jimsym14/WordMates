'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CaseSensitive, Globe, Handshake, Hourglass, Lock, Swords, Timer, Trophy, User, UserPlus } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SettingsSegmentedControl } from '@/components/settings-segmented-control';
import { FriendPicker, type PickedFriend } from '@/components/play/friend-picker';
import { howToSteps } from '@/components/play/how-to';
import { ACCENT, BestOfPicker, ClockPicker, LetterCountPicker, ModeHeader, ModeInfoPanel, PickerLabel, type Accent } from '@/components/play/mode-kit';
import { Arena, type ArenaMode } from '@/components/play/arena';
import { PrintScroll } from '@/components/print-scroll';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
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
 *  Multiplayer: Versus or Co-op (Versus can be ranked), a public or private
 *  lobby with an optional friend invite, then the rules. A private lobby's
 *  code and link are handed out from the lobby itself.
 */

interface SettingsModalProps {
  isOpen: boolean;
  gameType: GameType | null;
  onClose: () => void;
  inviteFriendId?: string;
  inviteFriendUsername?: string;
  prefilledPasscode?: string;
}

type Visibility = 'public' | 'private';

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

export function SettingsModal({ isOpen, gameType, onClose, inviteFriendId, inviteFriendUsername, prefilledPasscode }: SettingsModalProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { userId, user, profile } = useFirebase();
  const { playSound } = useSound();
  const guest = isGuestProfile(profile);
  const solo = gameType === 'solo';

  // Until tapped, an invite makes the lobby private and no invite leaves it public.
  const [picked, setPicked] = useState<Visibility | null>(null);
  const [friend, setFriend] = useState<PickedFriend | null>(null);
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<ArenaMode>('pvp');
  const [ranked, setRanked] = useState(false);
  const [wordLength, setWordLength] = useState(5);
  const [rounds, setRounds] = useState(1);
  const [matchTime, setMatchTime] = useState<'unlimited' | '3' | '5'>('unlimited');
  const [turnTime, setTurnTime] = useState<'unlimited' | '30' | '60'>('unlimited');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState(false);
  const visibility: Visibility = picked ?? (friend ? 'private' : 'public');
  const accent: Accent = solo ? 'pink' : ranked ? 'tomato' : mode === 'co-op' ? 'kelly' : 'cobalt';
  const seed = useQuipSeed(isOpen);
  const quip = pickQuip(solo ? 'solo' : ranked ? 'ranked' : mode === 'co-op' ? 'coop' : 'versus', seed);

  useEffect(() => {
    if (!isOpen) return;
    setInfo(false);
    // No sound here: whatever opened the modal already played its tap.
    const preset = inviteFriendId ? { uid: inviteFriendId, name: inviteFriendUsername ?? 'your friend' } : null;
    setFriend(preset);
    setPicked(prefilledPasscode ? 'private' : null);
    setCode(prefilledPasscode || makeCode());
    setMode('pvp');
    setRanked(false);
    setWordLength(5);
    setRounds(1);
    setMatchTime('unlimited');
    setTurnTime('unlimited');
  }, [isOpen, inviteFriendId, inviteFriendUsername, prefilledPasscode, guest]);

  const isPrivate = !solo && visibility === 'private';
  const ready = Boolean(userId);

  const start = async () => {
    if (!userId || !ready) return;
    playSound('ready');
    setBusy(true);
    try {
      const passcode = isPrivate ? code : '';
      const settings = {
        wordLength,
        matchTime,
        turnTime: solo ? 'unlimited' : turnTime,
        roundsSetting: !solo && mode === 'pvp' ? rounds : 1,
        visibility: isPrivate ? 'private' : 'public',
        passcode,
        gameType,
        multiplayerMode: solo ? null : mode,
        ranked: !solo && ranked,
        creatorId: userId,
        creatorDisplayName: profile?.username ?? user?.displayName ?? 'Player',
      };
      const token = await user?.getIdToken?.();
      if (!token) throw new Error('Not signed in');
      const gameId = await createGame(settings, firebaseConfig, token);
      if (!gameId) throw new Error('Failed');
      if (passcode) rememberLobbyPasscode(gameId, passcode);

      if (!solo && friend) {
        const url = `${window.location.origin}/lobby/${gameId}${passcode ? `?passcode=${encodeURIComponent(passcode)}` : ''}`;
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
        : friend
          ? `Invite ${friend.name}`
          : 'Open lobby';

  const night = !solo && ranked;
  const showInfo = () => {
    playSound('pop_tap');
    setInfo(true);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden p-0 [&>button:last-child]:z-20 [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          key={night ? 'fight' : 'plain'}
          accent={accent}
          fight={night}
          icon={solo ? <User className="h-6 w-6" /> : mode === 'co-op' ? <Handshake className="h-6 w-6" /> : <Swords className="h-6 w-6" />}
          title={solo ? 'Solo' : night ? 'Ranked' : mode === 'co-op' ? 'Co-op' : 'Versus'}
          blurb={quip}
          onInfo={showInfo}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => (
            <DialogDescription key={quip} className={cn(cls, 'animate-press-in text-current')}>
              {c}
            </DialogDescription>
          )}
        />

        <PrintScroll key={gameType} contentClassName="space-y-5 px-5 py-5">
          {solo ? (
            <>
              <section className="space-y-2">
                <PickerLabel icon={<CaseSensitive className="h-4 w-4" />}>Word length</PickerLabel>
                <LetterCountPicker value={wordLength} onChange={setWordLength} accent={accent} />
              </section>
              <section className="space-y-2">
                <PickerLabel icon={<Timer className="h-4 w-4" />}>Round clock</PickerLabel>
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
            </>
          ) : (
            <>
              <Arena
                mode={mode}
                ranked={ranked}
                onChange={(m, r) => {
                  setMode(m);
                  setRanked(r);
                }}
              />

              <section className="space-y-1.5">
                <PickerLabel
                  icon={visibility === 'private' ? <Lock className="h-4 w-4" /> : <Globe className="h-4 w-4" />}
                  hint={visibility === 'private' ? 'code or invite only' : 'listed in open lobbies'}
                >
                  Lobby
                </PickerLabel>
                <SettingsSegmentedControl
                  aria-label="Lobby visibility"
                  accent={accent}
                  compact
                  value={visibility}
                  onChange={setPicked}
                  options={[
                    {
                      value: 'public',
                      label: (
                        <>
                          <Globe className="h-3.5 w-3.5" /> Public
                        </>
                      ),
                    },
                    {
                      value: 'private',
                      label: (
                        <>
                          <Lock className="h-3.5 w-3.5" /> Private
                        </>
                      ),
                    },
                  ]}
                />
              </section>

              {!guest && (
                <section className="space-y-2">
                  <PickerLabel icon={<UserPlus className="h-4 w-4" />}>Invite a friend</PickerLabel>
                  <FriendPicker value={friend} onChange={setFriend} accent={accent} />
                </section>
              )}

              <section className="space-y-2">
                <PickerLabel icon={<CaseSensitive className="h-4 w-4" />}>Word length</PickerLabel>
                <LetterCountPicker value={wordLength} onChange={setWordLength} accent={accent} />
              </section>

              {mode === 'pvp' && (
                <section className="space-y-2">
                  <PickerLabel icon={<Trophy className="h-4 w-4" />}>Rounds</PickerLabel>
                  <BestOfPicker value={rounds} onChange={setRounds} accent={accent} />
                </section>
              )}

              <section className="space-y-2">
                <PickerLabel icon={<Timer className="h-4 w-4" />} hint="whole round">
                  Round clock
                </PickerLabel>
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

              <section className="space-y-2">
                <PickerLabel icon={<Hourglass className="h-4 w-4" />} hint="each guess">
                  Turn clock
                </PickerLabel>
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
            </>
          )}
        </PrintScroll>

        <div className="shrink-0 border-t-2 border-ink px-5 py-4 pb-safe">
          <button
            type="button"
            onClick={() => void start()}
            disabled={!ready || busy}
            className={cn('btn-press h-12 w-full text-base [--press:4px]', night ? 'fight-cta' : cn(ACCENT[accent].bg, ACCENT[accent].on))}
          >
            {night && <Swords className="h-4 w-4" aria-hidden />}
            {cta}
          </button>
        </div>
        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent={accent} title={solo ? 'Solo' : 'Multiplayer'} steps={howToSteps(solo ? 'solo' : 'multiplayer')} />
      </DialogContent>
    </Dialog>
  );
}
