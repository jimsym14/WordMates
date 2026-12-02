'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, Handshake, Link2, MessageCircleQuestion, CaseSensitive, Swords, User, UserPlus } from 'lucide-react';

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

  useEffect(() => {
    if (!game) return;
    playSound('pop_tap');
    setStyle(initialStyle ?? (invitee ? 'pvp' : 'solo'));
    setFriend(invitee ?? null);
    setHow(guest ? 'link' : 'friend');
    setWord('');
    setVariant('letters');
    setErr(null);
  }, [game, invitee, initialStyle, guest, playSound]);

  // "Anything" needs a person to answer, so it's always against a friend.
  const open = game === 'asks' && variant === 'open';
  const effStyle: PlayStyle = open ? 'pvp' : style;
  const social = effStyle === 'pvp' || effStyle === 'coop';
  const needsWord = game === 'asks' && effStyle === 'pvp';
  const wordOk = open ? word.trim().length >= 2 : word.length === 5;
  const ready = Boolean(userId) && (!social || how === 'link' || friend) && (!needsWord || wordOk);
  const rules = game === 'asks' ? ASKS_VARIANTS.find((v) => v.id === variant)?.rules : def?.rules;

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
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 space-y-0 px-5 pb-3 pt-5 text-left">
          <DialogTitle className="pr-10 font-display text-[2rem] font-extrabold leading-tight">{def?.name}</DialogTitle>
          <DialogDescription className="text-[0.95rem] text-ink-soft">{def?.blurb}</DialogDescription>
        </DialogHeader>
        <div className="mx-5 h-[3px]" style={{ background: def ? `hsl(var(--${def.accent}))` : undefined }} />

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {game === 'asks' && (
            <div className="space-y-2">
              <p className="text-[0.95rem] font-semibold">What you’re finding</p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="What you’re finding">
                {ASKS_VARIANTS.map((v) => {
                  const on = variant === v.id;
                  const Icon = v.id === 'open' ? MessageCircleQuestion : CaseSensitive;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        if (!on) playSound('click_pallo');
                        setVariant(v.id);
                        setWord('');
                      }}
                      className={cn(
                        'flex h-full flex-col items-start rounded-md border-2 border-ink p-3 text-left transition-[transform,box-shadow,background-color] duration-150',
                        on ? 'bg-ink text-paper shadow-[3px_3px_0_hsl(var(--pink))]' : 'bg-card hover:-translate-y-px',
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="mt-1.5 block font-display text-lg font-bold leading-tight">{v.name}</span>
                      <span className={cn('block text-[0.82rem] leading-snug', on ? 'opacity-80' : 'text-ink-soft')}>{v.blurb}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {open ? (
            <p className="rounded-md bg-paper-sunk px-3 py-2 text-sm">Played with a friend: you each answer the other’s questions.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="How to play">
              {STYLES.map(({ id, Icon, body }) => {
                const on = style === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      if (!on) playSound('click_pallo');
                      setStyle(id);
                    }}
                    className={cn(
                      'flex h-full flex-col items-start rounded-md border-2 border-ink p-3 text-left transition-[transform,box-shadow,background-color] duration-150',
                      on ? 'bg-ink text-paper shadow-[3px_3px_0_hsl(var(--pink))]' : 'bg-card hover:-translate-y-px',
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="mt-1.5 block font-display text-lg font-bold leading-tight">{STYLE_LABEL[id]}</span>
                    <span className={cn('block text-[0.82rem] leading-snug', on ? 'opacity-80' : 'text-ink-soft')}>{body}</span>
                  </button>
                );
              })}
            </div>
          )}

          {effStyle === 'bot' && (
            <div className="space-y-2 animate-press-in">
              <p className="text-[0.95rem] font-semibold">Bot strength</p>
              <SettingsSegmentedControl
                aria-label="Bot strength"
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
                <FriendPicker value={friend} onChange={setFriend} disabled={guest} />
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

          <details className="group rounded-md border-[1.5px] border-ink/25 px-3 py-2">
            <summary className="cursor-pointer select-none font-semibold">How it works</summary>
            <ul className="mt-2 space-y-1 text-[0.92rem]">
              {rules?.map((r) => (
                <li key={r} className="flex gap-2">
                  <span className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
                  {r}
                </li>
              ))}
            </ul>
          </details>
          {err && <p className="text-sm text-tomato">{err}</p>}
        </div>

        <div className="shrink-0 border-t-2 border-ink px-5 py-4 pb-safe">
          <button
            type="button"
            onClick={() => void start()}
            disabled={!ready || busy}
            className="btn-press h-12 w-full bg-pink text-base text-on-pink [--press:4px]"
          >
            {cta}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
