'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Bot, Dices, Grid2x2, Handshake, HelpCircle, KeyRound, Link2, MessageCircleQuestion, CaseSensitive, Puzzle, Route, Shuffle, Swords, User, UserPlus, type LucideIcon } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SettingsSegmentedControl } from '@/components/settings-segmented-control';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { socialPost } from '@/lib/social-client';
import { ASKS_VARIANTS, BOT_LEVELS, CROSSWORD_VARIANTS, STYLE_LABEL, WORD_GAME_BY_ID, type AsksVariant, type BotLevel, type CrosswordVariant, type PlayStyle, type WordGameId } from '@/lib/play/modes';
import { isGuestProfile } from '@/types/user';
import { cn } from '@/lib/utils';

import { FriendPicker, type PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ACCENT, DemoCipher, DemoCrossword, MiniTile, ModeHeader, ModeInfoPanel, OptionCard, useLoop } from './mode-kit';
import { PrintScroll } from '@/components/print-scroll';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';

const GAME_ICON: Record<WordGameId, LucideIcon> = { rack: Shuffle, trail: Route, splice: Puzzle, asks: HelpCircle, crossword: Grid2x2 };

const STYLES: { id: PlayStyle; Icon: typeof User }[] = [
  { id: 'solo', Icon: User },
  { id: 'bot', Icon: Bot },
  { id: 'pvp', Icon: Swords },
  { id: 'coop', Icon: Handshake },
];

/** Setup for Rack, Trail, Splice and Twenty-One: how to play, against whom, then go. */
export function WordGameModal({
  game,
  onClose,
  invitee,
  initialStyle,
}: {
  game: WordGameId | null;
  onClose: () => void;
  /** Pre-picked friend (e.g. from a profile card). */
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
    // No sound here: whatever opened the modal already played its tap.
    setStyle(initialStyle ?? (invitee ? 'pvp' : 'solo'));
    setFriend(invitee ?? null);
    setHow(guest ? 'link' : 'friend');
    setWord('');
    setVariant('letters');
    setCwVariant('clues');
    setErr(null);
    setInfo(false);
  }, [game, invitee, initialStyle, guest]);

  // "Anything" needs a person to answer, so it's always against a friend.
  const open = game === 'asks' && variant === 'open';
  // Twenty-One has one secret and one asker: there's nothing to do together, so no co-op.
  const styles = game === 'asks' ? STYLES.filter((s) => s.id !== 'coop') : STYLES;
  const effStyle: PlayStyle = open ? 'pvp' : game === 'asks' && style === 'coop' ? 'pvp' : style;
  const social = effStyle === 'pvp' || effStyle === 'coop';
  // Anything: nobody writes a secret up front. The dice decide who picks it.
  const needsWord = game === 'asks' && effStyle === 'pvp' && !open;
  const wordOk = open ? word.trim().length >= 2 : word.length === 5;
  const ready = Boolean(userId) && (!social || how === 'link' || friend) && (!needsWord || wordOk);
  const accent = open ? 'cobalt' : (def?.accent ?? 'pink');
  const GameIcon = open ? MessageCircleQuestion : game ? GAME_ICON[game] : User;

  const start = async () => {
    if (!game || !ready) return;
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const { id } = await socialPost<{ id: string }>('/api/play', {
        game,
        style: effStyle,
        variant: game === 'asks' ? variant : undefined,
        crosswordVariant: game === 'crossword' ? cwVariant : undefined,
        bot: effStyle === 'bot' ? bot : undefined,
        invitee: social && how === 'friend' ? friend?.uid : undefined,
        wordForThem: needsWord ? word : undefined,
      });
      if (social && how === 'friend' && friend) {
        // Drop the link in your chat with them too.
        void socialPost<{ chat?: { chatId?: string } }>('/api/chats/open', {
          context: 'friend',
          userId: friend.uid,
        })
          .then((r) =>
            r.chat?.chatId
              ? socialPost('/api/chats/message', {
                  chatId: r.chat.chatId,
                  text: `${def?.name}, ${open ? 'anything' : STYLE_LABEL[effStyle].toLowerCase()}: ${window.location.origin}/play/${id}`,
                })
              : null,
          )
          .catch(() => undefined);
        toast({ title: `Invite sent to ${friend.name}` });
      }
      onClose();
      router.push(`/play/${id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start the game');
    } finally {
      setBusy(false);
    }
  };

  const cta = !userId
    ? 'Connecting…'
    : busy
      ? 'Setting up…'
      : effStyle === 'solo'
        ? 'Play'
        : effStyle === 'bot'
          ? 'Play the bot'
          : how === 'friend'
            ? friend
              ? `Invite ${friend.name}`
              : 'Pick a friend'
            : 'Create link';

  return (
    <Dialog open={Boolean(game)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden p-0 [&>button:last-child]:z-20 [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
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

        <PrintScroll key={game} contentClassName="space-y-5 px-5 py-5">
          {game === 'crossword' && (
            <div className="space-y-2">
              <p className="text-[0.95rem] font-semibold">How you crack it</p>
              <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Crossword style">
                {CROSSWORD_VARIANTS.map((v) => {
                  const on = cwVariant === v.id;
                  return (
                    <OptionCard
                      key={v.id}
                      on={on}
                      accent={accent}
                      icon={v.id === 'clues' ? <BookOpen className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
                      title={v.name}
                      body={pickQuip(v.id === 'clues' ? 'crossword-clues' : 'crossword-cipher', seed)}
                      visual={
                        <span className="flex h-10 items-center justify-center rounded-md border-[1.5px] border-ink/20 bg-paper px-2 text-ink">
                          {v.id === 'clues' ? <DemoCrossword /> : <DemoCipher />}
                        </span>
                      }
                      onClick={() => {
                        if (on) return;
                        playSound('click_pallo');
                        setCwVariant(v.id);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {game === 'asks' && (
            <div className="space-y-2">
              <p className="text-[0.95rem] font-semibold">What you’re finding</p>
              <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="What you’re finding">
                {ASKS_VARIANTS.map((v) => (
                  <VariantCard
                    key={v.id}
                    id={v.id}
                    on={variant === v.id}
                    blurb={pickQuip(v.id === 'open' ? 'asks-open' : 'asks-letters', seed)}
                    onClick={() => {
                      if (variant === v.id) return;
                      playSound('click_pallo');
                      setVariant(v.id);
                      setWord('');
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {open ? (
            <OpenSteps />
          ) : (
            <div className="space-y-2">
              <p className="text-[0.95rem] font-semibold">Play</p>
              <div className={cn('grid gap-2', styles.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2')} role="radiogroup" aria-label="How to play">
                {styles.map(({ id, Icon }) => {
                  const on = effStyle === id;
                  return (
                    <OptionCard
                      key={id}
                      on={on}
                      accent={accent}
                      icon={<Icon className="h-4 w-4" />}
                      title={STYLE_LABEL[id]}
                      body={pickQuip(`style-${id}`, seed)}
                      rowOnPhone={styles.length === 3}
                      onClick={() => {
                        if (on) return;
                        playSound('click_pallo');
                        setStyle(id);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {effStyle === 'bot' && (
            <div className="space-y-2 animate-press-in">
              <p className="text-[0.95rem] font-semibold">Bot strength</p>
              <SettingsSegmentedControl
                aria-label="Bot strength"
                accent={accent}
                value={bot}
                onChange={setBot}
                options={BOT_LEVELS.map((b) => ({
                  value: b.id,
                  label: b.name,
                }))}
              />
            </div>
          )}

          {social && (
            <div className="space-y-3 animate-press-in">
              <SettingsSegmentedControl
                aria-label="Invite how"
                accent={accent}
                value={how}
                onChange={setHow}
                options={[
                  {
                    value: 'friend',
                    label: (
                      <>
                        <UserPlus className="h-4 w-4" /> A friend
                      </>
                    ),
                  },
                  {
                    value: 'link',
                    label: (
                      <>
                        <Link2 className="h-4 w-4" /> Any link
                      </>
                    ),
                  },
                ]}
              />
              {how === 'friend' ? (
                <FriendPicker value={friend} onChange={setFriend} disabled={guest} accent={accent} />
              ) : (
                <p className="text-sm text-ink-soft">First tap takes the seat.</p>
              )}
              {needsWord && !open && (
                <label className="block">
                  <span className="text-[0.95rem] font-semibold">Their word</span>
                  <span className="block text-xs text-ink-soft">Five letters. Be cruel.</span>
                  <input
                    value={word}
                    onChange={(e) =>
                      setWord(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z]/g, '')
                          .slice(0, 5),
                      )
                    }
                    className="mt-1.5 h-12 w-full rounded-md border-2 border-ink bg-card px-3 font-display text-xl font-bold uppercase tracking-widest"
                    autoCapitalize="none"
                    autoComplete="off"
                    spellCheck={false}
                    aria-label="Five-letter word for your opponent"
                  />
                </label>
              )}
            </div>
          )}

          {err && <p className="text-sm text-tomato">{err}</p>}
        </PrintScroll>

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
        {def && (
          <ModeInfoPanel
            open={info}
            onClose={() => setInfo(false)}
            accent={accent}
            title={def.name}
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

/* ── Twenty-One: the two rounds, each in its own skin ─────────────────── */

const LETTER_FRAMES = ['?????', 'S????', 'S?O??', 'S?O?E', 'SMOKE'];

function VariantCard({ id, on, blurb, onClick }: { id: AsksVariant; on: boolean; blurb: string; onClick: () => void }) {
  const f = useLoop(on ? 7 : 1, 650);
  const base = 'flex min-w-0 flex-col gap-2 overflow-hidden border-2 border-ink p-3 text-left';
  if (id === 'letters') {
    const word = LETTER_FRAMES[Math.min(f, LETTER_FRAMES.length - 1)];
    return (
      <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn('v-letters', base)}>
        <span className="flex h-7 items-center gap-[3px]" aria-hidden>
          {word.split('').map((c, i) => (
            <MiniTile key={`${i}-${c}`} ch={c} size={22} state={c === '?' ? 'filled' : word === 'SMOKE' ? 'correct' : 'present'} className={cn(c !== '?' && 'animate-stamp-in')} />
          ))}
        </span>
        <span>
          <span className="flex items-center gap-1.5 font-display text-[1.15rem] font-black uppercase leading-none tracking-[0.04em] sm:text-[1.3rem]">
            <CaseSensitive className="hidden h-5 w-5 shrink-0 min-[400px]:block" aria-hidden /> Letters
          </span>
          <span className={cn('mt-1 block truncate text-[0.78rem] leading-snug', on ? 'opacity-90' : 'text-ink-soft')}>{blurb}</span>
        </span>
      </button>
    );
  }
  const answer = ['Yes', 'No', 'Sometimes', 'Mostly'][on ? f % 4 : 2];
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cn('v-chat', base)}>
      <span className="flex h-7 items-center gap-1.5 text-[0.68rem] font-bold" aria-hidden>
        <span className="whitespace-nowrap rounded-full rounded-bl-sm border-[1.5px] border-current px-2 py-0.5">Alive?</span>
        <span key={answer} className="animate-stamp-in -rotate-3 whitespace-nowrap rounded-md border-[1.5px] border-ink bg-sun px-1.5 py-0.5 font-display font-black text-on-sun">
          {answer}
        </span>
      </span>
      <span>
        <span className="flex items-center gap-1.5 font-display text-[1.2rem] font-black italic leading-none sm:text-[1.35rem]">
          <Dices className="hidden h-5 w-5 shrink-0 min-[400px]:block" aria-hidden /> Anything
        </span>
        <span className={cn('mt-1 block truncate text-[0.78rem] leading-snug', on ? 'opacity-90' : 'text-ink-soft')}>{blurb}</span>
      </span>
    </button>
  );
}

/** How an Anything round runs, in three beats. */
function OpenSteps() {
  const steps: { Icon: LucideIcon; text: string }[] = [
    { Icon: Dices, text: 'Dice off, or agree who asks' },
    { Icon: HelpCircle, text: 'The winner picks a secret' },
    { Icon: MessageCircleQuestion, text: 'Twenty-one questions to crack it' },
  ];
  return (
    <ol className="grid gap-1.5">
      {steps.map(({ Icon, text }, i) => (
        <li key={text} className="flex items-center gap-2.5 rounded-md border-[1.5px] border-ink/25 bg-card px-3 py-2 text-sm font-semibold">
          <span className="numeral grid h-6 w-6 shrink-0 place-items-center rounded-full bg-cobalt text-xs font-black text-on-cobalt">{i + 1}</span>
          <Icon className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
          {text}
        </li>
      ))}
    </ol>
  );
}
