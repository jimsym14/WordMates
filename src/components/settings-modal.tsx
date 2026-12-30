'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Crown, Handshake, Play, Swords, Trophy, User } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { howToSteps } from '@/components/play/how-to';
import { ModeHeader, ModeInfoPanel, type Accent } from '@/components/play/mode-kit';
import { BubbleCta, BubblePillGroup } from '@/components/play/setup-wizard';
import {
  ClassicTimePickerModal,
  LettersPickerModal,
  LettersVisual,
  SettingCard,
  TimeBarVisual,
} from '@/components/play/picker-cards';
import { type ArenaMode } from '@/components/play/arena';
import { PrintScroll } from '@/components/print-scroll';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import { createGame } from '@/lib/actions/game';
import { rememberLobbyPasscode } from '@/lib/lobby-passcode';
import { sendGameInviteAction } from '@/lib/actions/notifications';
import { socialPost } from '@/lib/social-client';
import { useToast } from '@/hooks/use-toast';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';
import type { GameType } from '@/types/game';

interface SettingsModalProps {
  isOpen: boolean;
  gameType: GameType | null;
  onClose: () => void;
  inviteFriendId?: string;
  inviteFriendUsername?: string;
  prefilledPasscode?: string;
}

const SOLO_PREFS_KEY = 'wm-solo-settings';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** Short, unambiguous lobby code (no 0/O, 1/I). */
const makeCode = () =>
  Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

function readSoloPrefs(): { wordLength: 3 | 4 | 5 | 6; matchTime: 'unlimited' | '3' | '5' } {
  if (typeof window === 'undefined') return { wordLength: 5, matchTime: 'unlimited' };
  try {
    const raw = JSON.parse(window.localStorage.getItem(SOLO_PREFS_KEY) ?? '{}') as {
      wordLength?: number;
      matchTime?: string;
    };
    const wordLength =
      raw.wordLength === 3 || raw.wordLength === 4 || raw.wordLength === 6 ? raw.wordLength : 5;
    const matchTime = raw.matchTime === '3' || raw.matchTime === '5' ? raw.matchTime : 'unlimited';
    return { wordLength, matchTime };
  } catch {
    return { wordLength: 5, matchTime: 'unlimited' };
  }
}

export function SettingsModal({
  isOpen,
  gameType,
  onClose,
  inviteFriendId,
  inviteFriendUsername,
  prefilledPasscode,
}: SettingsModalProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { userId, user, profile } = useFirebase();
  const { playSound } = useSound();
  const solo = gameType === 'solo';

  const [friend, setFriend] = useState<{ uid: string; name: string } | null>(null);
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<ArenaMode>('pvp');
  const [ranked, setRanked] = useState(false);
  const [wordLength, setWordLength] = useState<3 | 4 | 5 | 6>(5);
  const [rounds, setRounds] = useState(1);
  const [matchTime, setMatchTime] = useState<'unlimited' | '3' | '5'>('unlimited');
  const [turnTime, setTurnTime] = useState<'unlimited' | '30' | '60'>('unlimited');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState(false);
  const [picker, setPicker] = useState<'letters' | 'time' | null>(null);

  const accent: Accent = solo ? 'pink' : ranked ? 'tomato' : mode === 'co-op' ? 'kelly' : 'cobalt';
  const seed = useQuipSeed(isOpen);
  const quip = pickQuip(solo ? 'solo' : ranked ? 'ranked' : mode === 'co-op' ? 'coop' : 'versus', seed);

  useEffect(() => {
    if (!isOpen) return;
    setInfo(false);
    setPicker(null);
    const preset = inviteFriendId ? { uid: inviteFriendId, name: inviteFriendUsername ?? 'your friend' } : null;
    setFriend(preset);
    setCode(prefilledPasscode || makeCode());
    setMode('pvp');
    setRanked(false);
    if (solo) {
      const prefs = readSoloPrefs();
      setWordLength(prefs.wordLength);
      setMatchTime(prefs.matchTime);
    } else {
      setWordLength(5);
      setMatchTime('unlimited');
    }
    setRounds(1);
    setTurnTime('unlimited');
    setBusy(false);
  }, [isOpen, solo, inviteFriendId, inviteFriendUsername, prefilledPasscode]);

  const persistSolo = (nextLen: 3 | 4 | 5 | 6, nextTime: 'unlimited' | '3' | '5') => {
    if (!solo) return;
    try {
      window.localStorage.setItem(SOLO_PREFS_KEY, JSON.stringify({ wordLength: nextLen, matchTime: nextTime }));
    } catch {
      /* ignore */
    }
  };

  const isPrivate = !solo;
  const ready = Boolean(userId);

  const start = async () => {
    if (!userId || !ready || busy) return;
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
          const chat = await socialPost<{ chat?: { chatId?: string } }>('/api/chats/open', {
            context: 'friend',
            userId: friend.uid,
          });
          if (chat.chat?.chatId)
            await socialPost('/api/chats/message', { chatId: chat.chat.chatId, text: `Join my table: ${url}` });
          toast({ title: `Invite sent to ${friend.name}` });
        } catch {
          toast({
            variant: 'destructive',
            title: 'Table ready, invite didn’t send',
            description: 'Share the link from the lobby.',
          });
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

  const night = !solo && ranked;
  const cta = !userId
    ? 'Connecting…'
    : busy
      ? 'Setting the type…'
      : solo
        ? 'Start game'
        : friend
          ? `Invite ${friend.name}`
          : 'Open lobby';

  const timeLabel = matchTime === 'unlimited' ? 'No clock' : `${matchTime} min`;
  const timeSub = solo
    ? matchTime === 'unlimited'
      ? 'Chill pace'
      : matchTime === '3'
        ? 'Brisk'
        : 'Classic'
    : turnTime === 'unlimited'
      ? 'Turn clock off'
      : `${turnTime}s per guess`;

  const topOverlayOpen = Boolean(picker || info);
  const closeTopOverlay = () => {
    if (picker) setPicker(null);
    else if (info) setInfo(false);
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(o) => {
        if (o) return;
        if (topOverlayOpen) {
          closeTopOverlay();
          return;
        }
        onClose();
      }}
    >
      <DialogContent
        topLayerOpen={topOverlayOpen}
        onCloseTopLayer={closeTopOverlay}
        className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink"
      >
        <ModeHeader
          key={night ? 'fight' : 'plain'}
          accent={accent}
          fight={night}
          icon={
            solo ? (
              <User className="h-6 w-6" />
            ) : mode === 'co-op' ? (
              <Handshake className="h-6 w-6" />
            ) : (
              <Swords className="h-6 w-6" />
            )
          }
          title={solo ? 'Solo' : night ? 'Ranked' : mode === 'co-op' ? 'Co-op' : 'Versus'}
          blurb={quip}
          onInfo={() => {
            playSound('pop_tap');
            setInfo(true);
          }}
          titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
          descSlot={(c, cls) => (
            <DialogDescription key={quip} className={cn(cls, 'animate-press-in text-current')}>
              {c}
            </DialogDescription>
          )}
        />

        <PrintScroll key={gameType} contentClassName="space-y-4 px-5 py-4">
          {!solo && (
            <div className="space-y-1.5">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Mode</span>
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-ink bg-paper p-1">
                {(
                  [
                    { id: 'casual', label: 'Versus', Icon: Swords, on: mode === 'pvp' && !ranked, tone: 'bg-cobalt text-on-cobalt' },
                    { id: 'ranked', label: 'Ranked', Icon: Crown, on: mode === 'pvp' && ranked, tone: 'bg-tomato text-on-tomato' },
                    { id: 'coop', label: 'Co-op', Icon: Handshake, on: mode === 'co-op', tone: 'bg-kelly text-on-kelly' },
                  ] as const
                ).map(({ id, label, Icon, on, tone }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      if (id === 'coop') {
                        setMode('co-op');
                        setRanked(false);
                      } else {
                        setMode('pvp');
                        setRanked(id === 'ranked');
                      }
                    }}
                    className={cn(
                      'flex h-10 items-center justify-center gap-1.5 rounded-xl border-[1.5px] text-xs font-black transition-colors',
                      on ? cn('border-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]', tone) : 'border-transparent text-ink-soft hover:bg-card hover:text-ink'
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Single-page stylized cards: tap Letters or Time to open visual picker modals */}
          <div className="grid grid-cols-2 gap-3">
            <SettingCard
              label="Letters"
              value={`${wordLength} letters`}
              sub={wordLength === 5 ? 'The classic' : wordLength <= 4 ? 'Quick & snappy' : 'Big brain'}
              visual={<LettersVisual length={wordLength} compact />}
              accent={accent}
              onClick={() => setPicker('letters')}
            />
            <SettingCard
              label={solo ? 'Clock' : 'Clocks'}
              value={timeLabel}
              sub={timeSub}
              visual={<TimeBarVisual mode={matchTime} />}
              accent={accent}
              onClick={() => setPicker('time')}
            />
          </div>

          {!solo && mode === 'pvp' && (
            <BubblePillGroup
              label="Rounds"
              icon={<Trophy className="h-4 w-4" />}
              accent={accent}
              value={rounds}
              onChange={setRounds}
              options={[
                { value: 1, label: '1', sub: 'Single' },
                { value: 3, label: '3', sub: 'Bo3' },
                { value: 5, label: '5', sub: 'Bo5' },
              ]}
            />
          )}

          {!solo && friend && (
            <p className="rounded-xl border border-dashed border-ink/30 bg-paper px-3 py-1.5 text-center text-xs font-bold text-ink-soft">
              Inviting <span className="text-ink">{friend.name}</span> to your private lobby
            </p>
          )}

          <BubbleCta
            accent={accent}
            loading={busy}
            disabled={!ready}
            icon={night ? <Swords className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            className={night ? 'fight-cta' : undefined}
            onClick={() => void start()}
          >
            {cta}
          </BubbleCta>
        </PrintScroll>

        <LettersPickerModal
          open={picker === 'letters'}
          value={wordLength}
          accent={accent}
          onSelect={(n) => {
            const len = n as 3 | 4 | 5 | 6;
            setWordLength(len);
            persistSolo(len, matchTime);
          }}
          onClose={() => setPicker(null)}
        />

        <ClassicTimePickerModal
          open={picker === 'time'}
          matchTime={matchTime}
          turnTime={turnTime}
          showTurnClock={!solo}
          accent={accent}
          onChangeMatch={(t) => {
            setMatchTime(t);
            persistSolo(wordLength, t);
          }}
          onChangeTurn={setTurnTime}
          onClose={() => setPicker(null)}
        />

        <ModeInfoPanel
          open={info}
          onClose={() => setInfo(false)}
          accent={accent}
          title={solo ? 'Solo' : 'Multiplayer'}
          steps={howToSteps(solo ? 'solo' : 'multiplayer')}
        />
      </DialogContent>
    </Dialog>
  );
}
