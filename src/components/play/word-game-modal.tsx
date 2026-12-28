'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Bot, CaseSensitive, Dices, Grid2x2, Handshake, HelpCircle, KeyRound, Link2, MessageCircleQuestion, Play, Puzzle, Route, Shuffle, Swords, User, UserPlus, type LucideIcon } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { socialPost } from '@/lib/social-client';
import { BOT_LEVELS, STYLE_LABEL, WORD_GAME_BY_ID, type AsksVariant, type BotLevel, type CrosswordVariant, type PlayStyle, type WordGameId } from '@/lib/play/modes';
import { isGuestProfile } from '@/types/user';
import { cn } from '@/lib/utils';

import { FriendPicker, type PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { DemoCipher, DemoCrossword, MiniTile, ModeHeader, ModeInfoPanel, useLoop } from './mode-kit';
import { BubbleChoice, BubbleCta, BubblePillGroup, WizardFrame, type WizardChip } from './setup-wizard';
import { PrintScroll } from '@/components/print-scroll';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';

const GAME_ICON: Record<WordGameId, LucideIcon> = { rack: Shuffle, trail: Route, splice: Puzzle, asks: HelpCircle, crossword: Grid2x2 };

type WizardStep = 'variant' | 'style' | 'bot' | 'who' | 'friend' | 'word' | 'open';

/** Animated bubbly step-by-step setup for Rack, Trail, Splice, Twenty-One and Crossword. */
export function WordGameModal({
  game,
  onClose,
  invitee,
  initialStyle,
}: {
  game: WordGameId | null;
  onClose: () => void;
  /** Pre-picked friend (e.g. from a profile card or chat). */
  invitee?: PickedFriend | null;
  initialStyle?: PlayStyle;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { profile, userId } = useFirebase();
  const { playSound } = useSound();
  const def = game ? WORD_GAME_BY_ID.get(game) : null;
  const guest = isGuestProfile(profile);
  const seed = useQuipSeed(game);

  const [step, setStep] = useState<WizardStep>('style');
  const [dir, setDir] = useState(1);

  const [style, setStyle] = useState<PlayStyle>('solo');
  const [bot, setBot] = useState<BotLevel>('steady');
  const [how, setHow] = useState<'friend' | 'link'>('friend');
  const [friend, setFriend] = useState<PickedFriend | null>(null);
  const [word, setWord] = useState('');
  const [variant, setVariant] = useState<AsksVariant>('letters');
  const [cwVariant, setCwVariant] = useState<CrosswordVariant>('clues');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!game) return;
    setDir(1);
    setStyle(initialStyle ?? (invitee ? 'pvp' : 'solo'));
    setFriend(invitee ?? null);
    setHow(guest && !invitee ? 'link' : 'friend');
    setBot('steady');
    setWord('');
    setVariant('letters');
    setCwVariant('clues');
    setErr(null);
    setInfo(false);
    setBusy(false);
    setStep(game === 'crossword' || game === 'asks' ? 'variant' : 'style');
  }, [game, invitee, initialStyle, guest]);

  const go = (next: WizardStep, d: number) => {
    setErr(null);
    setDir(d);
    setStep(next);
  };

  const open = game === 'asks' && variant === 'open';
  const accent = open ? 'cobalt' : (def?.accent ?? 'pink');
  const GameIcon = open ? MessageCircleQuestion : game ? GAME_ICON[game] : User;

  const launch = async (overrides?: {
    style?: PlayStyle;
    variant?: AsksVariant;
    cwVariant?: CrosswordVariant;
    how?: 'friend' | 'link';
    friend?: PickedFriend | null;
    bot?: BotLevel;
    word?: string;
  }) => {
    if (!game || !userId || busy) return;
    const effVariant = overrides?.variant ?? variant;
    const isOpen = game === 'asks' && effVariant === 'open';
    const effStyle: PlayStyle = isOpen ? 'pvp' : (overrides?.style ?? style);
    const effCw = overrides?.cwVariant ?? cwVariant;
    const effHow = overrides?.how ?? how;
    const effFriend = overrides?.friend !== undefined ? overrides.friend : friend;
    const effBot = overrides?.bot ?? bot;
    const effWord = overrides?.word ?? word;
    const social = effStyle === 'pvp' || effStyle === 'coop';
    const needsWord = game === 'asks' && effStyle === 'pvp' && !isOpen;

    if (social && effHow === 'friend' && !effFriend) return;
    if (needsWord && effWord.length !== 5) return;

    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const { id } = await socialPost<{ id: string }>('/api/play', {
        game,
        style: effStyle,
        variant: game === 'asks' ? effVariant : undefined,
        crosswordVariant: game === 'crossword' ? effCw : undefined,
        bot: effStyle === 'bot' ? effBot : undefined,
        invitee: social && effHow === 'friend' ? effFriend?.uid : undefined,
        wordForThem: needsWord ? effWord : undefined,
      });
      if (social && effHow === 'friend' && effFriend) {
        void socialPost<{ chat?: { chatId?: string } }>('/api/chats/open', {
          context: 'friend',
          userId: effFriend.uid,
        })
          .then((r) =>
            r.chat?.chatId
              ? socialPost('/api/chats/message', {
                  chatId: r.chat.chatId,
                  text: `${def?.name}, ${isOpen ? 'anything' : STYLE_LABEL[effStyle].toLowerCase()}: ${window.location.origin}/play/${id}`,
                })
              : null
          )
          .catch(() => undefined);
        toast({ title: `Invite sent to ${effFriend.name}` });
      }
      onClose();
      router.push(`/play/${id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start the game');
    } finally {
      setBusy(false);
    }
  };

  // Determine step numbering for progress dots
  const hasVariantStep = game === 'crossword' || game === 'asks';
  const totalSteps = open ? 3 : style === 'pvp' || style === 'coop' ? (hasVariantStep ? 4 : 3) : hasVariantStep ? 3 : 2;
  const stepIndex = (() => {
    if (step === 'variant') return 0;
    if (step === 'style' || step === 'open') return hasVariantStep ? 1 : 0;
    if (step === 'bot' || step === 'who') return hasVariantStep ? 2 : 1;
    return hasVariantStep ? 3 : 2;
  })();

  const chips: WizardChip[] = [];
  if (game === 'crossword' && step !== 'variant') {
    chips.push({ label: cwVariant === 'clues' ? 'Dictionary' : 'Codeword', accent, onClick: () => go('variant', -1) });
  }
  if (game === 'asks' && step !== 'variant') {
    chips.push({ label: open ? 'Anything' : 'Letters', accent, onClick: () => go('variant', -1) });
  }
  if ((step === 'bot' || step === 'who' || step === 'friend' || step === 'word') && !open) {
    chips.push({ label: STYLE_LABEL[style], accent, onClick: () => go('style', -1) });
  }
  if (step === 'word' && friend && how === 'friend') {
    chips.push({ label: `Vs ${friend.name}`, accent: 'pink', onClick: () => go('friend', -1) });
  }

  const handleBack = () => {
    if (step === 'style' || step === 'open') return hasVariantStep ? go('variant', -1) : undefined;
    if (step === 'bot' || step === 'who') return go('style', -1);
    if (step === 'friend') return go(open ? 'open' : 'who', -1);
    if (step === 'word') return go(how === 'friend' && !invitee ? 'friend' : open ? 'open' : 'who', -1);
  };

  const canGoBack = !(step === 'variant' || (!hasVariantStep && step === 'style'));

  const pickStyle = (s: PlayStyle) => {
    setStyle(s);
    if (s === 'solo') {
      void launch({ style: 'solo' });
      return;
    }
    if (s === 'bot') {
      go('bot', 1);
      return;
    }
    if (invitee) {
      setFriend(invitee);
      setHow('friend');
      if (game === 'asks' && !open) go('word', 1);
      else void launch({ style: s, how: 'friend', friend: invitee });
      return;
    }
    go('who', 1);
  };

  const stepTitle = (() => {
    if (step === 'variant') return game === 'crossword' ? 'Pick a crossword style' : 'What are you finding?';
    if (step === 'style') return 'How do you want to play?';
    if (step === 'open') return 'Challenge someone';
    if (step === 'bot') return 'Pick bot strength';
    if (step === 'who') return style === 'coop' ? 'Invite a teammate' : 'Who are you playing?';
    if (step === 'friend') return 'Pick a friend';
    return 'Pick their 5-letter word';
  })();

  const stepSubtitle = (() => {
    if (step === 'variant') return game === 'crossword' ? 'Both modes support live 1v1 racing & chat!' : 'Choose a flavor of Twenty-One.';
    if (step === 'style') return 'Tap an option to keep going.';
    if (step === 'open') return 'Dice decide who hides the secret word.';
    if (step === 'bot') return 'Choose your challenger and launch.';
    if (step === 'who') return 'Play directly with a friend or share a link.';
    if (step === 'friend') return 'We’ll also drop the link in your chat.';
    return 'They get 21 yes/no questions to crack it.';
  })();

  return (
    <Dialog open={Boolean(game)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden rounded-3xl p-0 [&>button:last-child]:z-20 [&>button:last-child]:rounded-full [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        {def && (
          <ModeHeader
            accent={accent}
            icon={<GameIcon className="h-6 w-6" />}
            title={open ? 'Anything' : def.name}
            blurb={open ? 'Dice, a secret, twenty-one questions' : pickQuip(def.id, seed)}
            onInfo={() => {
              playSound('pop_tap');
              setInfo(true);
            }}
            titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
            descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
          />
        )}

        <PrintScroll key={game} contentClassName="px-5 py-4">
          <WizardFrame
            stepKey={step}
            direction={dir}
            stepIndex={Math.min(stepIndex, totalSteps - 1)}
            totalSteps={totalSteps}
            accent={accent}
            chips={chips}
            onBack={canGoBack ? handleBack : undefined}
            title={stepTitle}
            subtitle={stepSubtitle}
          >
            {step === 'variant' && game === 'crossword' && (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<BookOpen className="h-5 w-5" />}
                  title="Dictionary"
                  badge="Classic"
                  description={pickQuip('crossword-clues', seed)}
                  accent={accent}
                  selected={cwVariant === 'clues'}
                  visual={
                    <span className="inline-flex h-10 items-center justify-center rounded-xl border-[1.5px] border-ink/20 bg-paper px-2.5 text-ink">
                      <DemoCrossword />
                    </span>
                  }
                  onClick={() => {
                    setCwVariant('clues');
                    go('style', 1);
                  }}
                />
                <BubbleChoice
                  icon={<KeyRound className="h-5 w-5" />}
                  title="Codeword"
                  badge="Cipher"
                  description={pickQuip('crossword-cipher', seed)}
                  accent="cobalt"
                  selected={cwVariant === 'cipher'}
                  visual={
                    <span className="inline-flex h-10 items-center justify-center rounded-xl border-[1.5px] border-ink/20 bg-paper px-2.5 text-ink">
                      <DemoCipher />
                    </span>
                  }
                  onClick={() => {
                    setCwVariant('cipher');
                    go('style', 1);
                  }}
                />
              </div>
            )}

            {step === 'variant' && game === 'asks' && (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<Dices className="h-5 w-5" />}
                  title="Anything"
                  badge="Dice duel"
                  description={pickQuip('asks-open', seed)}
                  accent="cobalt"
                  selected={variant === 'open'}
                  visual={<MiniAnythingPreview />}
                  onClick={() => {
                    setVariant('open');
                    setStyle('pvp');
                    setWord('');
                    go('open', 1);
                  }}
                />
                <BubbleChoice
                  icon={<CaseSensitive className="h-5 w-5" />}
                  title="Letters"
                  description={pickQuip('asks-letters', seed)}
                  accent="sun"
                  selected={variant === 'letters'}
                  visual={<MiniLettersPreview />}
                  onClick={() => {
                    setVariant('letters');
                    setWord('');
                    go('style', 1);
                  }}
                />
              </div>
            )}

            {step === 'open' && (
              <div className="space-y-3 pt-0.5">
                <OpenSteps />
                {invitee ? (
                  <BubbleCta
                    accent="cobalt"
                    loading={busy}
                    disabled={!userId}
                    icon={<Dices className="h-4 w-4" />}
                    onClick={() => void launch({ style: 'pvp', variant: 'open', how: 'friend', friend: invitee })}
                  >
                    {busy ? 'Setting up…' : `Challenge ${invitee.name}`}
                  </BubbleCta>
                ) : (
                  <div className="space-y-2.5">
                    {!guest && (
                      <BubbleChoice
                        icon={<UserPlus className="h-5 w-5" />}
                        title="Invite a friend"
                        description="Drop the duel link right in their chat."
                        accent="pink"
                        onClick={() => {
                          setHow('friend');
                          go('friend', 1);
                        }}
                      />
                    )}
                    <BubbleChoice
                      icon={<Link2 className="h-5 w-5" />}
                      title="Create invite link"
                      description="Share it anywhere — first tap sits down."
                      accent="cobalt"
                      disabled={!userId || busy}
                      onClick={() => {
                        setHow('link');
                        void launch({ style: 'pvp', variant: 'open', how: 'link', friend: null });
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {step === 'style' && (
              <div className="space-y-2.5 pt-0.5">
                <BubbleChoice
                  icon={<User className="h-5 w-5" />}
                  title="Solo"
                  description={pickQuip('style-solo', seed)}
                  accent={accent}
                  disabled={!userId || busy}
                  onClick={() => pickStyle('solo')}
                />
                <BubbleChoice
                  icon={<Bot className="h-5 w-5" />}
                  title="Vs bot"
                  description={pickQuip('style-bot', seed)}
                  accent="cobalt"
                  onClick={() => pickStyle('bot')}
                />
                <BubbleChoice
                  icon={<Swords className="h-5 w-5" />}
                  title="Vs friend"
                  badge="1v1"
                  description={pickQuip('style-pvp', seed)}
                  accent="pink"
                  onClick={() => pickStyle('pvp')}
                />
                {game !== 'asks' && (
                  <BubbleChoice
                    icon={<Handshake className="h-5 w-5" />}
                    title="Co-op"
                    description={pickQuip('style-coop', seed)}
                    accent="kelly"
                    onClick={() => pickStyle('coop')}
                  />
                )}
              </div>
            )}

            {step === 'bot' && (
              <div className="space-y-4 pt-1">
                <BubblePillGroup
                  label="Bot difficulty"
                  accent={accent}
                  value={bot}
                  onChange={setBot}
                  options={BOT_LEVELS.map((b) => ({
                    value: b.id,
                    label: b.name,
                    sub: b.id === 'easy' ? 'Chill' : b.id === 'steady' ? 'Balanced' : 'Fast',
                  }))}
                />
                <BubbleCta
                  accent={accent}
                  loading={busy}
                  disabled={!userId}
                  icon={<Play className="h-4 w-4 fill-current" />}
                  onClick={() => void launch({ style: 'bot', bot })}
                >
                  {busy ? 'Setting up…' : 'Play the bot'}
                </BubbleCta>
              </div>
            )}

            {step === 'who' && (
              <div className="space-y-2.5 pt-0.5">
                {!guest && (
                  <BubbleChoice
                    icon={<UserPlus className="h-5 w-5" />}
                    title="Invite a friend"
                    description="Pick from your friends list — we’ll DM the link."
                    accent="pink"
                    onClick={() => {
                      setHow('friend');
                      go('friend', 1);
                    }}
                  />
                )}
                <BubbleChoice
                  icon={<Link2 className="h-5 w-5" />}
                  title="Create invite link"
                  description="First person to open the link joins your table."
                  accent="kelly"
                  disabled={!userId || busy}
                  onClick={() => {
                    setHow('link');
                    setFriend(null);
                    if (game === 'asks' && !open) go('word', 1);
                    else void launch({ how: 'link', friend: null });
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
                    if (!f) return;
                    setHow('friend');
                    if (game === 'asks' && !open) {
                      go('word', 1);
                    }
                  }}
                  disabled={guest}
                  accent={accent}
                />
                {friend && !(game === 'asks' && !open) && (
                  <BubbleCta
                    accent={accent}
                    loading={busy}
                    disabled={!userId}
                    icon={<Play className="h-4 w-4 fill-current" />}
                    onClick={() => void launch({ how: 'friend', friend })}
                  >
                    {busy ? 'Sending…' : `Invite ${friend.name}`}
                  </BubbleCta>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setHow('link');
                    setFriend(null);
                    if (game === 'asks' && !open) go('word', 1);
                    else void launch({ how: 'link', friend: null });
                  }}
                  className="btn-bubble h-10 w-full rounded-2xl bg-card text-xs text-ink"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Create a shareable link instead
                </button>
              </div>
            )}

            {step === 'word' && (
              <div className="space-y-3.5 pt-0.5">
                <label className="block">
                  <span className="text-sm font-extrabold text-ink">Secret word for {friend && how === 'friend' ? friend.name : 'your opponent'}</span>
                  <span className="mt-0.5 block text-xs font-semibold text-ink-soft">Five letters. Be cruel.</span>
                  <input
                    value={word}
                    onChange={(e) => setWord(e.target.value.toLowerCase().replace(/[^a-z]/g, '').slice(0, 5))}
                    className="mt-2 h-14 w-full rounded-2xl border-2 border-ink bg-card px-4 text-center font-display text-2xl font-black uppercase tracking-[0.3em] text-ink shadow-print-sm"
                    autoCapitalize="none"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="•••••"
                    autoFocus
                    aria-label="Five-letter word for your opponent"
                  />
                </label>
                <BubbleCta
                  accent={accent}
                  loading={busy}
                  disabled={!userId || word.length !== 5}
                  icon={<Play className="h-4 w-4 fill-current" />}
                  onClick={() => void launch({ word })}
                >
                  {word.length !== 5 ? `${5 - word.length} more letter${5 - word.length === 1 ? '' : 's'}` : friend && how === 'friend' ? `Challenge ${friend.name}` : 'Create link'}
                </BubbleCta>
              </div>
            )}

            {err && <p className="rounded-xl border-2 border-tomato bg-tomato/15 px-3 py-2 text-sm font-bold text-tomato">{err}</p>}
          </WizardFrame>
        </PrintScroll>

        {def && (
          <ModeInfoPanel
            open={info}
            onClose={() => setInfo(false)}
            accent={accent}
            title={def.name}
            helpId={
              game === 'asks'
                ? variant === 'open'
                  ? 'asks-open'
                  : 'asks-letters'
                : game === 'crossword'
                  ? cwVariant === 'cipher'
                    ? 'crossword-cipher'
                    : 'crossword-clues'
                  : (game as 'rack' | 'trail' | 'splice')
            }
            steps={howToSteps(
              game === 'asks'
                ? variant === 'open'
                  ? 'asks-open'
                  : 'asks-letters'
                : game === 'crossword'
                  ? cwVariant === 'cipher'
                    ? 'crossword-cipher'
                    : 'crossword-clues'
                  : (game as 'rack' | 'trail' | 'splice')
            )}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

const LETTER_FRAMES = ['?????', 'S????', 'S?O??', 'S?O?E', 'SMOKE'];

function MiniLettersPreview() {
  const f = useLoop(7, 650);
  const word = LETTER_FRAMES[Math.min(f, LETTER_FRAMES.length - 1)];
  return (
    <span className="inline-flex h-7 items-center gap-[3px]" aria-hidden>
      {word.split('').map((c, i) => (
        <MiniTile key={`${i}-${c}`} ch={c} size={22} state={c === '?' ? 'filled' : word === 'SMOKE' ? 'correct' : 'present'} />
      ))}
    </span>
  );
}

function MiniAnythingPreview() {
  const f = useLoop(4, 900);
  const answer = ['Yes', 'No', 'Sometimes', 'Mostly'][f % 4];
  return (
    <span className="inline-flex h-7 items-center gap-1.5 text-[0.68rem] font-bold" aria-hidden>
      <span className="whitespace-nowrap rounded-full rounded-bl-sm border-[1.5px] border-current px-2 py-0.5">Alive?</span>
      <span key={answer} className="animate-stamp-in -rotate-3 whitespace-nowrap rounded-md border-[1.5px] border-ink bg-sun px-1.5 py-0.5 font-display font-black text-on-sun">
        {answer}
      </span>
    </span>
  );
}

function OpenSteps() {
  const steps: { Icon: LucideIcon; text: string }[] = [
    { Icon: Dices, text: 'Roll 3D dice in the center to settle who hides' },
    { Icon: HelpCircle, text: 'The winner locks in a secret anything' },
    { Icon: MessageCircleQuestion, text: 'Twenty-one questions to crack it' },
  ];
  return (
    <ol className="grid gap-1.5">
      {steps.map(({ Icon, text }, i) => (
        <li key={text} className="flex items-center gap-2.5 rounded-2xl border-2 border-ink/20 bg-card px-3 py-2 text-xs font-extrabold text-ink">
          <span className="numeral grid h-6 w-6 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-cobalt text-xs font-black text-on-cobalt">{i + 1}</span>
          <Icon className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );
}
