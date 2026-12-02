'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Handshake, HelpCircle, Link2, MessageCircleQuestion, CaseSensitive, Puzzle, Route, Shuffle, Swords, User, UserPlus } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SettingsSegmentedControl } from '@/components/settings-segmented-control';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { socialPost } from '@/lib/social-client';
import { ASKS_VARIANTS, BOT_LEVELS, STYLE_LABEL, WORD_GAME_BY_ID, type AsksVariant, type BotLevel, type PlayStyle, type WordGameId } from '@/lib/play/modes';
import { isGuestProfile } from '@/types/user';
import { cn } from '@/lib/utils';

import { FriendPicker, type PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { ACCENT, MiniTile, ModeHeader, ModeInfoPanel, OptionCard } from './mode-kit';

const GAME_ICON: Record<WordGameId, typeof User> = { rack: Shuffle, trail: Route, splice: Puzzle, asks: HelpCircle };

const STYLES: { id: PlayStyle; Icon: typeof User; body: string }[] = [
  { id: 'solo', Icon: User, body: 'Beat your best' },
  { id: 'bot', Icon: Bot, body: 'Same board, a computer rival' },
  { id: 'pvp', Icon: Swords, body: 'Same board, higher score wins' },
  { id: 'coop', Icon: Handshake, body: 'One team score' },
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

  const [style, setStyle] = useState<PlayStyle>('solo');
  const [bot, setBot] = useState<BotLevel>('steady');
  const [how, setHow] = useState<'friend' | 'link'>('friend');
  const [friend, setFriend] = useState<PickedFriend | null>(null);
  const [word, setWord] = useState('');
  const [variant, setVariant] = useState<AsksVariant>('letters');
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
    setErr(null);
    setInfo(false);
  }, [game, invitee, initialStyle, guest]);

  // "Anything" needs a person to answer, so it's always against a friend.
  const open = game === 'asks' && variant === 'open';
  const effStyle: PlayStyle = open ? 'pvp' : style;
  const social = effStyle === 'pvp' || effStyle === 'coop';
  const needsWord = game === 'asks' && effStyle === 'pvp';
  const wordOk = open ? word.trim().length >= 2 : word.length === 5;
  const ready = Boolean(userId) && (!social || how === 'link' || friend) && (!needsWord || wordOk);
  const accent = def?.accent ?? 'pink';
  const GameIcon = game ? GAME_ICON[game] : User;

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
            title={def.name}
            blurb={def.blurb}
            onInfo={() => {
              playSound('pop_tap');
              setInfo(true);
            }}
            titleSlot={(c, cls) => <DialogTitle className={cls}>{c}</DialogTitle>}
            descSlot={(c, cls) => <DialogDescription className={cn(cls, 'text-current')}>{c}</DialogDescription>}
          />
        )}

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {game === 'asks' && (
            <div className="space-y-2">
              <p className="text-[0.95rem] font-semibold">What you’re finding</p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="What you’re finding">
                {ASKS_VARIANTS.map((v) => {
                  const on = variant === v.id;
                  const Icon = v.id === 'open' ? MessageCircleQuestion : CaseSensitive;
                  return (
                    <OptionCard
                      key={v.id}
                      on={on}
                      accent={accent}
                      icon={<Icon className="h-4 w-4" />}
                      title={v.name}
                      body={v.id === 'open' ? 'Ask anything in your own words' : 'Ask about its letters'}
                      visual={
                        v.id === 'open' ? (
                          <span className="flex h-7 items-center gap-1">
                            <span className="rounded-lg rounded-bl-sm border-[1.5px] border-current bg-paper/20 px-1.5 text-[0.68rem] font-bold">Is it alive?</span>
                            <span className="text-lg">🗼</span>
                          </span>
                        ) : (
                          <span className="flex h-7 items-center gap-[3px]">
                            {'?????'.split('').map((c, i) => (
                              <MiniTile key={i} ch={c} size={20} />
                            ))}
                          </span>
                        )
                      }
                      onClick={() => {
                        if (on) return;
                        playSound('click_pallo');
                        setVariant(v.id);
                        setWord('');
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {open ? (
            <p className="rounded-md bg-paper-sunk px-3 py-2 text-sm">Played with a friend: you each answer the other’s questions.</p>
          ) : (
            <div className="space-y-2">
              <p className="text-[0.95rem] font-semibold">Play</p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="How to play">
                {STYLES.map(({ id, Icon, body }) => {
                  const on = style === id;
                  return (
                    <OptionCard
                      key={id}
                      on={on}
                      accent={accent}
                      icon={<Icon className="h-4 w-4" />}
                      title={STYLE_LABEL[id]}
                      body={body}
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
                <p className="text-sm text-ink-soft">You get a link to send. The first person to open it takes the seat.</p>
              )}
              {needsWord && open && (
                <label className="block">
                  <span className="text-[0.95rem] font-semibold">Something for them to find</span>
                  <span className="block text-xs text-ink-soft">A person, place or thing. They write yours when they join.</span>
                  <input
                    value={word}
                    onChange={(e) => setWord(e.target.value.slice(0, 40))}
                    placeholder="e.g. a lighthouse"
                    className="mt-1.5 h-12 w-full rounded-md border-2 border-ink bg-card px-3 text-lg font-semibold"
                    autoComplete="off"
                    aria-label="Something for your opponent to find"
                  />
                </label>
              )}
              {needsWord && !open && (
                <label className="block">
                  <span className="text-[0.95rem] font-semibold">Their word</span>
                  <span className="block text-xs text-ink-soft">Five letters. They pick yours when they join.</span>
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
        {def && (
          <ModeInfoPanel
            open={info}
            onClose={() => setInfo(false)}
            accent={accent}
            title={def.name}
            steps={howToSteps(game === 'asks' ? (variant === 'open' ? 'asks-open' : 'asks-letters') : (game as 'rack' | 'trail' | 'splice'))}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
