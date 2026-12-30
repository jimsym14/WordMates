'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Bot, CaseSensitive, Dices, Grid2x2, Handshake, HelpCircle, KeyRound, MessageCircleQuestion, Play, Puzzle, Route, Shuffle, Swords, User, type LucideIcon } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { setCachedPlayView } from '@/lib/play/client-cache';
import { BOT_LEVELS, STYLE_LABEL, WORD_GAME_BY_ID, type AsksVariant, type BotLevel, type CrosswordVariant, type PlayStyle, type WordGameId } from '@/lib/play/modes';
import { pickQuip, useQuipSeed } from '@/lib/play/quips';
import type { PlayView } from '@/lib/play/server';
import { socialPost } from '@/lib/social-client';
import { cn } from '@/lib/utils';

import { type PickedFriend } from './friend-picker';
import { howToSteps } from './how-to';
import { DemoCipher, DemoCrossword, ModeHeader, ModeInfoPanel } from './mode-kit';
import { BubbleCta } from './setup-wizard';
import { PrintScroll } from '@/components/print-scroll';

const GAME_ICON: Record<WordGameId, LucideIcon> = {
  rack: Shuffle,
  trail: Route,
  splice: Puzzle,
  asks: HelpCircle,
  crossword: Grid2x2,
};

/** Single-page low-friction setup for Rack, Trail, Splice, Twenty-One and Crossword. */
export function WordGameModal({
  game,
  onClose,
  invitee,
  initialStyle,
}: {
  game: WordGameId | null;
  onClose: () => void;
  invitee?: PickedFriend | null;
  initialStyle?: PlayStyle;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const def = game ? WORD_GAME_BY_ID.get(game) : null;
  const seed = useQuipSeed(game);

  const [style, setStyle] = useState<PlayStyle>('solo');
  const [bot, setBot] = useState<BotLevel>('steady');
  const [word, setWord] = useState('');
  const [variant, setVariant] = useState<AsksVariant>('letters');
  const [cwVariant, setCwVariant] = useState<CrosswordVariant>('clues');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);

  useEffect(() => {
    if (!game) return;
    setStyle(initialStyle ?? (invitee ? 'pvp' : 'solo'));
    setBot('steady');
    setWord('');
    setVariant('letters');
    setCwVariant('clues');
    setErr(null);
    setInfo(false);
    setBusy(false);
  }, [game, invitee, initialStyle]);

  const open = game === 'asks' && variant === 'open';
  const accent = open ? 'cobalt' : (def?.accent ?? 'pink');
  const GameIcon = open ? MessageCircleQuestion : game ? GAME_ICON[game] : User;
  const effStyle: PlayStyle = open ? 'pvp' : style;
  const needsWord = game === 'asks' && effStyle === 'pvp' && !open;

  const launch = async (overrideStyle?: PlayStyle) => {
    if (!game || !userId || busy) return;
    const s = open ? 'pvp' : (overrideStyle ?? style);
    const social = s === 'pvp' || s === 'coop';
    const wantWord = game === 'asks' && s === 'pvp' && !open;
    if (wantWord && word.length !== 5) return;

    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      const res = await socialPost<{ id: string; view?: PlayView }>('/api/play', {
        game,
        style: s,
        variant: game === 'asks' ? variant : undefined,
        crosswordVariant: game === 'crossword' ? cwVariant : undefined,
        bot: s === 'bot' ? bot : undefined,
        invitee: social ? invitee?.uid : undefined,
        wordForThem: wantWord ? word : undefined,
      });
      if (res.view) setCachedPlayView(userId, res.id, res.view);
      if (social && invitee) {
        void socialPost<{ chat?: { chatId?: string } }>('/api/chats/open', {
          context: 'friend',
          userId: invitee.uid,
        })
          .then((r) =>
            r.chat?.chatId
              ? socialPost('/api/chats/message', {
                  chatId: r.chat.chatId,
                  text: `${def?.name}, ${open ? 'anything' : STYLE_LABEL[s].toLowerCase()}: ${window.location.origin}/play/${res.id}`,
                })
              : null
          )
          .catch(() => undefined);
        toast({ title: `Invite sent to ${invitee.name}` });
      }
      onClose();
      router.push(`/play/${res.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start the game');
    } finally {
      setBusy(false);
    }
  };

  const modeButtons: { id: PlayStyle; label: string; Icon: LucideIcon }[] = [
    { id: 'solo', label: 'Solo', Icon: User },
    { id: 'bot', label: 'Bot', Icon: Bot },
    { id: 'pvp', label: '1v1', Icon: Swords },
    ...(game !== 'asks' ? [{ id: 'coop' as const, label: 'Co-op', Icon: Handshake }] : []),
  ];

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

        <PrintScroll key={game} contentClassName="space-y-4 px-5 py-4">
          {game === 'crossword' && (
            <div className="space-y-1.5">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Style</span>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'clues', label: 'Dictionary', sub: 'Real clues', Icon: BookOpen, visual: <DemoCrossword /> },
                    { id: 'cipher', label: 'Codeword', sub: 'Number cipher', Icon: KeyRound, visual: <DemoCipher /> },
                  ] as const
                ).map((opt) => {
                  const active = cwVariant === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        playSound('click_pallo');
                        setCwVariant(opt.id);
                      }}
                      className={cn(
                        'flex flex-col items-center gap-1.5 rounded-2xl border-2 border-ink p-2.5 text-center transition-transform hover:-translate-y-0.5',
                        active ? 'bg-cobalt text-on-cobalt shadow-print-sm' : 'bg-card text-ink'
                      )}
                    >
                      <span className="inline-flex h-9 items-center justify-center rounded-lg border border-ink/20 bg-paper px-2 text-ink">
                        {opt.visual}
                      </span>
                      <span className="flex items-center gap-1 font-display text-sm font-black leading-none">
                        <opt.Icon className="h-3.5 w-3.5" /> {opt.label}
                      </span>
                      <span className={cn('text-[0.65rem] font-bold', active ? 'opacity-90' : 'text-ink-soft')}>
                        {opt.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {game === 'asks' && (
            <div className="space-y-1.5">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Variant</span>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'letters', label: 'Letters', sub: '5-letter word', Icon: CaseSensitive },
                    { id: 'open', label: 'Anything', sub: 'Dice & free Q&A', Icon: Dices },
                  ] as const
                ).map((opt) => {
                  const active = variant === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        playSound('click_pallo');
                        setVariant(opt.id);
                        if (opt.id === 'open') setStyle('pvp');
                      }}
                      className={cn(
                        'flex flex-col items-center gap-1 rounded-2xl border-2 border-ink py-2.5 text-center',
                        active ? (opt.id === 'open' ? 'bg-cobalt text-on-cobalt shadow-print-sm' : 'bg-pink text-on-pink shadow-print-sm') : 'bg-card text-ink'
                      )}
                    >
                      <opt.Icon className="h-4 w-4" />
                      <span className="font-display text-sm font-black leading-none">{opt.label}</span>
                      <span className={cn('text-[0.65rem] font-bold', active ? 'opacity-90' : 'text-ink-soft')}>
                        {opt.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!open && (
            <div className="space-y-1.5">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Mode</span>
              <div
                className={cn(
                  'grid gap-1.5 rounded-2xl border-2 border-ink bg-paper p-1',
                  modeButtons.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
                )}
              >
                {modeButtons.map(({ id, label, Icon }) => {
                  const active = style === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        playSound('click_pallo');
                        setStyle(id);
                      }}
                      className={cn(
                        'flex h-10 flex-col items-center justify-center gap-0.5 rounded-xl border-[1.5px] text-[0.68rem] font-black transition-colors',
                        active
                          ? 'border-ink bg-ink text-paper shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                          : 'border-transparent text-ink-soft hover:bg-card hover:text-ink'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {open && (
            <p className="rounded-xl border-2 border-dashed border-ink/25 bg-paper px-3 py-2.5 text-center text-xs font-bold text-ink-soft">
              Roll 3D dice in the lobby to decide who hides a secret anything, then crack it in 21 yes/no questions.
            </p>
          )}

          {!open && style === 'bot' && (
            <div className="space-y-1.5">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Bot level</span>
              <div className="flex gap-1.5">
                {BOT_LEVELS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setBot(b.id);
                    }}
                    className={cn(
                      'h-9 flex-1 rounded-xl border-2 border-ink text-xs font-black',
                      bot === b.id ? 'bg-sun text-on-sun shadow-print-sm' : 'bg-card text-ink'
                    )}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {needsWord && (
            <label className="block">
              <span className="text-xs font-black uppercase tracking-wider text-ink-soft">
                Secret 5-letter word for {invitee?.name ?? 'your opponent'}
              </span>
              <input
                value={word}
                onChange={(e) => setWord(e.target.value.toLowerCase().replace(/[^a-z]/g, '').slice(0, 5))}
                className="mt-1.5 h-12 w-full rounded-2xl border-2 border-ink bg-card px-4 text-center font-display text-xl font-black uppercase tracking-[0.3em] text-ink shadow-print-sm"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                placeholder="•••••"
                aria-label="Five-letter word for your opponent"
              />
            </label>
          )}

          {err && <p className="rounded-xl border-2 border-tomato bg-tomato/15 px-3 py-2 text-sm font-bold text-tomato">{err}</p>}

          <BubbleCta
            accent={accent}
            loading={busy}
            disabled={!userId || (needsWord && word.length !== 5)}
            icon={open ? <Dices className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            onClick={() => void launch()}
          >
            {needsWord && word.length !== 5
              ? `${5 - word.length} more letter${5 - word.length === 1 ? '' : 's'}`
              : open
                ? invitee
                  ? `Challenge ${invitee.name}`
                  : 'Open Anything Table'
                : effStyle === 'solo'
                  ? `Play ${def?.name ?? ''}`
                  : effStyle === 'bot'
                    ? 'Play vs Bot'
                    : effStyle === 'coop'
                      ? 'Open Co-op Table'
                      : invitee
                        ? `Challenge ${invitee.name}`
                        : 'Open 1v1 Lobby'}
          </BubbleCta>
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
