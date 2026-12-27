'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CaseSensitive, Crown, Globe, Handshake, Hourglass, Lock, Play, Swords, Timer, Trophy, User, UserPlus } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { FriendPicker, type PickedFriend } from '@/components/play/friend-picker';
import { howToSteps } from '@/components/play/how-to';
import { ModeHeader, ModeInfoPanel, type Accent } from '@/components/play/mode-kit';
import { BubbleChoice, BubbleCta, BubblePillGroup, WizardFrame, type WizardChip } from '@/components/play/setup-wizard';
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
import { isGuestProfile } from '@/types/user';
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

type Visibility = 'public' | 'private';
type MultiStep = 'mode' | 'who' | 'friend' | 'rules';
type SoloStep = 'length' | 'clock';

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

  const [step, setStep] = useState<MultiStep>('mode');
  const [soloStep, setSoloStep] = useState<SoloStep>('length');
  const [dir, setDir] = useState(1);

  const [visibility, setVisibility] = useState<Visibility>('public');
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

  const accent: Accent = solo ? 'pink' : ranked ? 'tomato' : mode === 'co-op' ? 'kelly' : 'cobalt';
  const seed = useQuipSeed(isOpen);
  const quip = pickQuip(solo ? 'solo' : ranked ? 'ranked' : mode === 'co-op' ? 'coop' : 'versus', seed);

  useEffect(() => {
    if (!isOpen) return;
    setInfo(false);
    setDir(1);
    const preset = inviteFriendId ? { uid: inviteFriendId, name: inviteFriendUsername ?? 'your friend' } : null;
    setFriend(preset);
    setVisibility(preset || prefilledPasscode ? 'private' : 'public');
    setCode(prefilledPasscode || makeCode());
    setMode('pvp');
    setRanked(false);
    setWordLength(5);
    setRounds(1);
    setMatchTime('unlimited');
    setTurnTime('unlimited');
    setStep('mode');
    setSoloStep('length');
    setBusy(false);
  }, [isOpen, inviteFriendId, inviteFriendUsername, prefilledPasscode, guest]);

  const goMulti = (next: MultiStep, d: number) => {
    setDir(d);
    setStep(next);
  };
  const goSolo = (next: SoloStep, d: number) => {
    setDir(d);
    setSoloStep(next);
  };

  const isPrivate = !solo && visibility === 'private';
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

  const modeLabel = ranked ? 'Ranked Versus' : mode === 'co-op' ? 'Co-op' : 'Versus';
  const whoLabel = friend ? `With ${friend.name}` : visibility === 'private' ? 'Private link' : 'Public lobby';

  const multiStepIndex = step === 'mode' ? 0 : step === 'who' || step === 'friend' ? 1 : 2;
  const multiChips: WizardChip[] = [];
  if (step !== 'mode') {
    multiChips.push({ label: modeLabel, accent, onClick: () => goMulti('mode', -1) });
  }
  if (step === 'rules') {
    multiChips.push({ label: whoLabel, accent: friend ? 'pink' : visibility === 'private' ? 'sun' : 'kelly', onClick: () => goMulti('who', -1) });
  }

  const night = !solo && ranked;
  const cta = !userId
    ? 'Connecting…'
    : busy
      ? 'Setting the type…'
      : solo
        ? 'Start game'
        : friend
          ? `Invite ${friend.name}`
          : visibility === 'private'
            ? 'Open private lobby'
            : 'Open public lobby';

  const handleMultiBack = () => {
    if (step === 'who') goMulti('mode', -1);
    else if (step === 'friend') goMulti('who', -1);
    else if (step === 'rules') goMulti(friend && !inviteFriendId ? 'friend' : inviteFriendId ? 'mode' : 'who', -1);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <ModeHeader
          key={night ? 'fight' : 'plain'}
          accent={accent}
          fight={night}
          icon={solo ? <User className="h-6 w-6" /> : mode === 'co-op' ? <Handshake className="h-6 w-6" /> : <Swords className="h-6 w-6" />}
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

        <PrintScroll key={gameType} contentClassName="px-5 py-4">
          {solo ? (
            <WizardFrame
              stepKey={soloStep}
              direction={dir}
              stepIndex={soloStep === 'length' ? 0 : 1}
              totalSteps={2}
              accent={accent}
              chips={soloStep === 'clock' ? [{ label: `${wordLength} letters`, accent, onClick: () => goSolo('length', -1) }] : []}
              onBack={soloStep === 'clock' ? () => goSolo('length', -1) : undefined}
              title={soloStep === 'length' ? 'How many letters?' : 'Pick your clock'}
              subtitle={soloStep === 'length' ? 'Tap a length to jump right in.' : 'Take it easy or race the timer.'}
            >
              {soloStep === 'length' ? (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {[
                    { n: 3, sample: 'CAT', hint: 'Quick warm-up' },
                    { n: 4, sample: 'WORD', hint: 'Snappy & fun' },
                    { n: 5, sample: 'SLATE', hint: 'The classic' },
                    { n: 6, sample: 'PLANET', hint: 'Big brain mode' },
                  ].map(({ n, sample, hint }) => {
                    const active = wordLength === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          playSound('pop_tap');
                          setWordLength(n);
                          goSolo('clock', 1);
                        }}
                        className={cn(
                          'bubble-card flex flex-col items-center justify-center gap-2 rounded-2xl px-3 py-4 text-center transition-transform hover:-translate-y-0.5 active:translate-y-1',
                          active ? 'bg-pink text-on-pink' : 'bg-card text-ink hover:bg-paper-raised'
                        )}
                      >
                        <span className="flex items-center justify-center gap-[3px]" aria-hidden>
                          {sample.split('').map((ch, idx) => (
                            <span
                              key={idx}
                              className={cn(
                                'grid place-items-center rounded-[4px] border-[1.5px] border-ink font-display font-black leading-none',
                                n >= 6 ? 'h-5 w-5 text-[0.6rem]' : 'h-6 w-6 text-[0.68rem]',
                                idx === 0
                                  ? 'bg-kelly text-on-kelly'
                                  : idx === sample.length - 1
                                    ? 'bg-sun text-on-sun'
                                    : active
                                      ? 'bg-paper text-ink'
                                      : 'bg-paper-sunk text-ink'
                              )}
                            >
                              {ch}
                            </span>
                          ))}
                        </span>
                        <div className="space-y-0.5">
                          <span className="numeral block font-display text-xl font-black leading-none">{n} letters</span>
                          <span className={cn('block text-[0.7rem] font-extrabold', active ? 'opacity-90' : 'text-ink-soft')}>{hint}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-4 pt-1">
                  {/* Live board + clock visual preview */}
                  <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-ink/20 bg-paper p-3">
                    <div className="flex gap-1" aria-hidden>
                      {Array.from({ length: wordLength }, (_, i) => (
                        <span
                          key={i}
                          className="tile h-8 w-8 rounded-[6px] border-2 text-sm"
                          data-state={i === 0 ? 'correct' : i === wordLength - 1 ? 'present' : undefined}
                          data-filled="true"
                        >
                          {'PLANET'[i]}
                        </span>
                      ))}
                    </div>
                    <div className="flex w-44 items-center gap-2">
                      <Timer className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
                      <div className="h-2 flex-1 overflow-hidden rounded-full border border-ink bg-card">
                        <div
                          className={cn(
                            'h-full transition-all duration-300',
                            matchTime === 'unlimited' ? 'w-full bg-kelly/40' : matchTime === '3' ? 'w-1/2 bg-tomato' : 'w-4/5 bg-sun'
                          )}
                        />
                      </div>
                      <span className="numeral text-[0.68rem] font-black text-ink-soft">
                        {matchTime === 'unlimited' ? '∞' : `${matchTime}m`}
                      </span>
                    </div>
                  </div>
                  <BubblePillGroup
                    label="Round clock"
                    icon={<Timer className="h-4 w-4" />}
                    accent={accent}
                    value={matchTime}
                    onChange={setMatchTime}
                    options={[
                      { value: 'unlimited', label: 'Off', sub: 'Chill' },
                      { value: '3', label: '3 min', sub: 'Brisk' },
                      { value: '5', label: '5 min', sub: 'Classic' },
                    ]}
                  />
                  <BubbleCta accent={accent} loading={busy} disabled={!ready} icon={<Play className="h-4 w-4 fill-current" />} onClick={() => void start()}>
                    {cta}
                  </BubbleCta>
                </div>
              )}
            </WizardFrame>
          ) : (
            <WizardFrame
              stepKey={step}
              direction={dir}
              stepIndex={multiStepIndex}
              totalSteps={3}
              accent={accent}
              chips={multiChips}
              onBack={step !== 'mode' ? handleMultiBack : undefined}
              title={
                step === 'mode'
                  ? 'Pick your mode'
                  : step === 'who'
                    ? 'Who’s joining?'
                    : step === 'friend'
                      ? 'Pick a friend'
                      : 'Table rules'
              }
              subtitle={
                step === 'mode'
                  ? 'Tap any mode to continue.'
                  : step === 'who'
                    ? 'Invite someone directly or open a lobby.'
                    : step === 'friend'
                      ? 'We’ll drop a private link right in their chat.'
                      : 'Ready to go — tweak anything or open the table.'
              }
            >
              {step === 'mode' && (
                <div className="space-y-2.5 pt-0.5">
                  <BubbleChoice
                    icon={<Swords className="h-5 w-5" />}
                    title="Versus"
                    badge="Casual"
                    description="Go head-to-head. No rating on the line."
                    accent="cobalt"
                    selected={mode === 'pvp' && !ranked}
                    onClick={() => {
                      setMode('pvp');
                      setRanked(false);
                      goMulti(inviteFriendId ? 'rules' : 'who', 1);
                    }}
                  />
                  <BubbleChoice
                    icon={<Crown className="h-5 w-5" />}
                    title="Ranked Versus"
                    badge="Elo stakes"
                    description="High-stakes 1v1 for the leaderboard."
                    accent="tomato"
                    selected={mode === 'pvp' && ranked}
                    onClick={() => {
                      setMode('pvp');
                      setRanked(true);
                      goMulti(inviteFriendId ? 'rules' : 'who', 1);
                    }}
                  />
                  <BubbleChoice
                    icon={<Handshake className="h-5 w-5" />}
                    title="Co-op"
                    description="Share the board and crack the word together."
                    accent="kelly"
                    selected={mode === 'co-op'}
                    onClick={() => {
                      setMode('co-op');
                      setRanked(false);
                      goMulti(inviteFriendId ? 'rules' : 'who', 1);
                    }}
                  />
                </div>
              )}

              {step === 'who' && (
                <div className="space-y-2.5 pt-0.5">
                  {!guest && (
                    <BubbleChoice
                      icon={<UserPlus className="h-5 w-5" />}
                      title="Invite a friend"
                      description="Private seat with a link sent to your chat."
                      accent="pink"
                      onClick={() => {
                        setVisibility('private');
                        goMulti('friend', 1);
                      }}
                    />
                  )}
                  <BubbleChoice
                    icon={<Lock className="h-5 w-5" />}
                    title="Private link & code"
                    description="Share a code or link — invite only."
                    accent="sun"
                    onClick={() => {
                      setFriend(null);
                      setVisibility('private');
                      goMulti('rules', 1);
                    }}
                  />
                  <BubbleChoice
                    icon={<Globe className="h-5 w-5" />}
                    title="Public open lobby"
                    description="Listed in Lobbies so anyone can jump in."
                    accent="kelly"
                    onClick={() => {
                      setFriend(null);
                      setVisibility('public');
                      goMulti('rules', 1);
                    }}
                  />
                </div>
              )}

              {step === 'friend' && (
                <div className="space-y-3 pt-0.5">
                  <FriendPicker
                    value={friend}
                    onChange={(f) => {
                      setFriend(f);
                      if (f) {
                        setVisibility('private');
                        goMulti('rules', 1);
                      }
                    }}
                    accent={accent}
                  />
                  <BubbleCta
                    accent="sun"
                    onClick={() => {
                      setFriend(null);
                      setVisibility('private');
                      goMulti('rules', 1);
                    }}
                    icon={<Lock className="h-4 w-4" />}
                  >
                    Use a shareable link instead
                  </BubbleCta>
                </div>
              )}

              {step === 'rules' && (
                <div className="space-y-3.5 pt-0.5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink">
                        <CaseSensitive className="h-4 w-4 text-ink-soft" /> Word length
                      </span>
                      <span className="numeral text-[0.7rem] font-black text-ink-soft">{wordLength} tiles wide</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Word length">
                      {[3, 4, 5, 6].map((n) => {
                        const on = wordLength === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => {
                              playSound('click_pallo');
                              setWordLength(n);
                            }}
                            className={cn(
                              'flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-ink py-2.5 transition-all',
                              on
                                ? accent === 'tomato'
                                  ? 'bg-tomato text-on-tomato shadow-print-sm -translate-y-0.5'
                                  : accent === 'kelly'
                                    ? 'bg-kelly text-on-kelly shadow-print-sm -translate-y-0.5'
                                    : 'bg-cobalt text-on-cobalt shadow-print-sm -translate-y-0.5'
                                : 'bg-card text-ink hover:-translate-y-px'
                            )}
                          >
                            <span className="flex items-center gap-[2px]" aria-hidden>
                              {Array.from({ length: n }, (_, k) => (
                                <span
                                  key={k}
                                  className={cn(
                                    'h-2.5 w-2.5 rounded-[2px] border border-current/70',
                                    k === 0 ? 'bg-kelly' : on ? 'bg-paper/90' : 'bg-paper-sunk'
                                  )}
                                />
                              ))}
                            </span>
                            <span className="numeral text-sm font-black leading-none">{n}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {mode === 'pvp' && (
                    <BubblePillGroup
                      label="Rounds"
                      icon={<Trophy className="h-4 w-4" />}
                      accent={accent}
                      value={rounds}
                      onChange={setRounds}
                      options={[
                        { value: 1, label: '1', sub: '● Single' },
                        { value: 3, label: '3', sub: '●●● Bo3' },
                        { value: 5, label: '5', sub: '●●●●● Bo5' },
                      ]}
                    />
                  )}
                  <BubblePillGroup
                    label="Round clock"
                    icon={<Timer className="h-4 w-4" />}
                    hint="whole round"
                    accent={accent}
                    value={matchTime}
                    onChange={setMatchTime}
                    options={[
                      { value: 'unlimited', label: 'Off' },
                      { value: '3', label: '3 min' },
                      { value: '5', label: '5 min' },
                    ]}
                  />
                  <BubblePillGroup
                    label="Turn clock"
                    icon={<Hourglass className="h-4 w-4" />}
                    hint="each guess"
                    accent={accent}
                    value={turnTime}
                    onChange={setTurnTime}
                    options={[
                      { value: 'unlimited', label: 'Off' },
                      { value: '30', label: '30s' },
                      { value: '60', label: '60s' },
                    ]}
                  />
                  <div className="pt-1">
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
                  </div>
                </div>
              )}
            </WizardFrame>
          )}
        </PrintScroll>

        <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent={accent} title={solo ? 'Solo' : 'Multiplayer'} steps={howToSteps(solo ? 'solo' : 'multiplayer')} />
      </DialogContent>
    </Dialog>
  );
}
