'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowLeft, BookmarkPlus, Copy, Gift, Loader2, MoreHorizontal, Reply, Send, SmilePlus, X } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { useVisualViewport } from '@/hooks/use-visual-viewport';
import type { ChatMessage, useChatRoom } from '@/hooks/use-chat-room';
import { ChatMediaBubble, STICKER_SAVED_EVENT } from '@/components/chat/chat-media';
import { GiftChatCard } from '@/components/chat/gift-chat-card';
import { MediaPicker } from '@/components/chat/media-picker';
import { StickerSheetFullDialog, type SavedStickerItem } from '@/components/chat/save-sticker-dialog';
import { PLAY_LINK, PlayChatCard } from '@/components/chat/play-chat-card';
import { PairProvider, RivalryStrip } from '@/components/chat/rivalry';
import { GiftPackDialog, type GiftPackDialogTarget } from '@/components/market/gift-pack-dialog';
import { BannerArt } from '@/components/cosmetics/banner-art';
import { useLooks, type PlayerLooks } from '@/components/cosmetics/use-looks';
import { NameInk, TitleLine } from '@/components/cosmetics/looks';
import { ProfileFrame } from '@/components/profile-frame';
import { ModeArt, MODE_META } from '@/components/play/mode-meta';
import { DEFAULT_EQUIPPED } from '@/lib/rewards/catalog';
import { resolvePatternColors } from '@/lib/rewards/palettes';
import { socialPost, SocialClientError } from '@/lib/social-client';
import {
  compressStickerBlob,
  compressStickerUrl,
  extractStickerFromClipboard,
} from '@/lib/sticker-image';
import type { ChatMediaPayload, ChatStickerMediaPayload } from '@/types/chat';
import { cn } from '@/lib/utils';

/**
 * One conversation, used everywhere people talk: the Chat page, the friends
 * window and the in-game bubble. Built for phones first:
 *  - the host sizes it to the *visible* viewport, so the composer sits right on
 *    the keyboard; while the keyboard is up the header shrinks to one line
 *  - the newest message stays in view as the keyboard opens and closes
 *  - Send never steals focus, so the keyboard stays up between messages
 *  - fields are 16px so iOS never zooms
 */

export type ChatRoom = ReturnType<typeof useChatRoom>;

const LOBBY_LINK = /(https?:\/\/[^\s]+)?\/lobby\/([A-Za-z0-9_-]+)(\?passcode=([A-Za-z0-9]+))?/;
const QUICK_REACTIONS = ['❤️', '😂', '👍', '😮', '😢', '🔥'];

function dayLabel(d: Date) {
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function ChatThread({
  room,
  title,
  subtitle,
  avatar,
  onBack,
  backLabel = 'Back',
  actions,
  overlay,
  names,
  partnerId,
  partnerLooks,
  placeholder,
  emptyState,
  onJoinLink,
  disabled,
  disabledNote,
  titleAs,
  className,
}: {
  room: ChatRoom;
  title: ReactNode;
  /** Status under the name: online, typing, last seen. Hidden while the keyboard is up. */
  subtitle?: ReactNode;
  avatar?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  /** Buttons at the right of the header (Play, close). */
  actions?: ReactNode;
  /** Something that hangs from the header (a menu). */
  overlay?: ReactNode;
  /** Sender id → display name, for replies and group rooms. */
  names?: Record<string, string>;
  /** In a one-to-one chat: whose read receipt and typing to show. */
  partnerId?: string;
  /** Optional initial look snapshot (e.g. from friend summary) so the header renders immediately. */
  partnerLooks?: Partial<PlayerLooks> | null;
  placeholder?: string;
  emptyState?: ReactNode;
  onJoinLink?: (href: string) => void;
  disabled?: boolean;
  disabledNote?: string;
  /** Wrap the title (e.g. a DialogTitle for screen readers). */
  titleAs?: (children: ReactNode, className: string) => ReactNode;
  className?: string;
}) {
  const { userId } = useFirebase();
  const { equipped, available: rewardsAvailable } = useRewards();
  const { playSound } = useSound();
  const { toast } = useToast();
  const { keyboardOpen } = useVisualViewport();
  const { status, chatId, isTemporary, messages, sendMessage, sendReaction, typingUsers, sendTyping, markMessagesRead, readReceipts, membership, error } = room;
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [savingStickerId, setSavingStickerId] = useState<string | null>(null);
  const [fullStickerTarget, setFullStickerTarget] = useState<ChatStickerMediaPayload | null>(null);
  const [below, setBelow] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  const lastCount = useRef(0);
  const lastMessageId = useRef<string | null>(null);
  const lastScrollTopRef = useRef(0);
  const initialLockUntilRef = useRef(Date.now() + 2500);
  const nameOf = (id: string | null | undefined) => (id === userId ? 'You' : (id && names?.[id]) || 'Player');

  const pinToBottom = () => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    lastScrollTopRef.current = el.scrollTop;
  };

  // Re-arm sticky bottom whenever opening a different conversation.
  useLayoutEffect(() => {
    stick.current = true;
    lastMessageId.current = null;
    setBelow(0);
    lastCount.current = 0;
    initialLockUntilRef.current = Date.now() + 2500;
    const id = requestAnimationFrame(pinToBottom);
    return () => cancelAnimationFrame(id);
  }, [chatId]);

  // Keep the newest message in view whenever the viewport OR inner message list resizes
  // (keyboard opening, PlayChatCards expanding asynchronously, media loading).
  useEffect(() => {
    const listEl = listRef.current;
    const contentEl = contentRef.current;
    if (!listEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (stick.current || Date.now() < initialLockUntilRef.current) pinToBottom();
    });
    ro.observe(listEl);
    if (contentEl) ro.observe(contentEl);
    return () => ro.disconnect();
  }, [chatId]);

  useEffect(() => {
    if (!stick.current) return;
    const id = requestAnimationFrame(pinToBottom);
    return () => cancelAnimationFrame(id);
  }, [keyboardOpen]);

  const readAtOpen = useMemo(() => Date.now(), [chatId]);
  const lastReadAt = useMemo(() => {
    const raw = (membership as { lastReadAt?: unknown } | null | undefined)?.lastReadAt;
    const t = raw instanceof Date ? raw.getTime() : typeof raw === 'string' ? Date.parse(raw) : (raw as { toMillis?: () => number } | undefined)?.toMillis?.();
    return typeof t === 'number' && !Number.isNaN(t) ? t : readAtOpen;
    // Only the value at open matters; later reads shouldn't move the divider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(membership), chatId]);
  const firstNew = messages.findIndex((m) => m.senderId !== userId && m.sentAt && new Date(m.sentAt).getTime() > lastReadAt);

  const toBottom = (smooth = false) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    lastScrollTopRef.current = el.scrollTop;
    stick.current = true;
    setBelow(0);
  };
  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledUp = el.scrollTop < lastScrollTopRef.current - 4;
    if (distFromBottom < 80) {
      stick.current = true;
      setBelow(0);
    } else if (scrolledUp && distFromBottom > 100) {
      stick.current = false;
      initialLockUntilRef.current = 0;
    }
    lastScrollTopRef.current = el.scrollTop;
    setMenuFor(null);
  };
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    // A sliding 100-message window can gain a message without growing.
    const previous = lastMessageId.current;
    const index = previous ? messages.findIndex((m) => m.id === previous) : -1;
    const added = index >= 0 ? messages.length - index - 1 : Math.max(0, messages.length - lastCount.current);
    lastMessageId.current = messages.at(-1)?.id ?? null;
    if (lastCount.current === 0 && messages.length > 0) {
      initialLockUntilRef.current = Date.now() + 2500;
      stick.current = true;
      pinToBottom();
      requestAnimationFrame(() => { if (stick.current) pinToBottom(); });
    } else if (stick.current || Date.now() < initialLockUntilRef.current) {
      pinToBottom();
    } else if (added > 0) {
      setBelow((b) => b + added);
    }
    if (added > 0 && lastCount.current > 0) {
      const last = messages[messages.length - 1];
      if (last && last.senderId !== userId) playSound('quick_pop');
    }
    lastCount.current = messages.length;
  }, [messages, playSound, userId]);

  useEffect(() => {
    if (status === 'ready' && messages.length && document.visibilityState === 'visible') void markMessagesRead();
  }, [markMessagesRead, messages.length, status]);

  const resize = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, keyboardOpen ? 96 : 128)}px`;
  };

  const send = async () => {
    const t = text.trim();
    if (!t || disabled) return;
    setText('');
    if (inputRef.current) inputRef.current.style.height = 'auto';
    const r = replyTo;
    setReplyTo(null);
    stick.current = true;
    sendTyping?.(false);
    playSound('tap');
    try {
      await sendMessage(t, { replyTo: r });
    } catch (e) {
      // Keep any newer draft intact if a slow send fails.
      if (inputRef.current && !inputRef.current.value) {
        setText(t);
        setReplyTo((current) => current ?? r);
        requestAnimationFrame(() => { if (inputRef.current) resize(inputRef.current); });
      }
      toast({ variant: 'destructive', title: 'Message not sent', description: e instanceof Error ? e.message : 'Try again.' });
    }
  };

  const sendMedia = async (media: ChatMediaPayload) => {
    if (disabled || status !== 'ready') return;
    const r = replyTo;
    setReplyTo(null);
    setMediaOpen(false);
    stick.current = true;
    sendTyping?.(false);
    try {
      await sendMessage('', { replyTo: r, media });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Not sent', description: e instanceof Error ? e.message : 'Try again.' });
    }
  };

  // In temporary game/lobby chats, pasting a sticker image directly into the
  // composer sends it right away as a match-only ephemeral sticker.
  const handleComposerPaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!isTemporary || !chatId || disabled || status !== 'ready') return;
    const extracted = extractStickerFromClipboard(e.clipboardData);
    if (!extracted) return;
    e.preventDefault();
    try {
      const compressed =
        extracted.kind === 'blob'
          ? await compressStickerBlob(extracted.blob)
          : await compressStickerUrl(extracted.src);
      const res = await socialPost<{
        sticker: { id: string; url: string; width: number; height: number; ephemeral: true };
      }>('/api/stickers/ephemeral', {
        chatId,
        image: compressed.dataUrl,
        width: compressed.width,
        height: compressed.height,
      });
      if (res.sticker) {
        playSound('pop_tap');
        await sendMedia({
          kind: 'sticker',
          stickerId: res.sticker.id,
          url: res.sticker.url,
          ephemeral: true,
          width: res.sticker.width,
          height: res.sticker.height,
        });
      }
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Sticker not sent',
        description: err instanceof Error ? err.message : 'Try again.',
      });
    }
  };

  const react = (m: ChatMessage, emoji: string) => {
    setMenuFor(null);
    if (!m.id) return;
    playSound('pop_tap');
    void sendReaction(m.id, emoji);
  };
  const reply = (m: ChatMessage) => {
    setMenuFor(null);
    setReplyTo(m);
    inputRef.current?.focus();
  };
  const copy = async (m: ChatMessage) => {
    setMenuFor(null);
    try {
      await navigator.clipboard.writeText(m.text ?? '');
      toast({ title: 'Copied' });
    } catch {
      /* clipboard blocked */
    }
  };
  const saveSticker = async (media: ChatStickerMediaPayload) => {
    setMenuFor(null);
    if (savingStickerId) return;
    setSavingStickerId(media.stickerId);
    try {
      const res = await socialPost<{ sticker: SavedStickerItem; duplicate?: boolean }>('/api/stickers', {
        sourceStickerId: media.stickerId,
        ephemeral: Boolean(media.ephemeral),
      });
      if (res.sticker && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(STICKER_SAVED_EVENT, { detail: { sticker: res.sticker, removedIds: [] } })
        );
      }
      playSound(res.duplicate ? 'pop_tap' : 'success_green');
      toast({
        title: res.duplicate ? 'Already on your sheet' : 'Sticker saved!',
        description: res.duplicate
          ? 'This sticker is already saved.'
          : 'Added to your sticker sheet.',
      });
    } catch (err) {
      if (err instanceof SocialClientError && err.code === 'sticker_cap_reached') {
        playSound('pop_tap');
        setFullStickerTarget(media);
        return;
      }
      const message =
        err instanceof SocialClientError ? err.message : 'Could not save sticker right now.';
      toast({ variant: 'destructive', title: 'Could not save sticker', description: message });
    } finally {
      setSavingStickerId(null);
    }
  };
  const jumpTo = (id?: string) => {
    if (!id) return;
    const el = listRef.current?.querySelector(`[data-mid="${id}"]`) as HTMLElement | null;
    if (!el) return;
    stick.current = false;
    initialLockUntilRef.current = 0;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.animate([{ backgroundColor: 'hsl(var(--sun) / 0.45)' }, { backgroundColor: 'transparent' }], { duration: 1200 });
  };

  const theirReadAt = partnerId ? readReceipts?.[partnerId] : undefined;
  const theirRead = theirReadAt instanceof Date ? theirReadAt.getTime() : 0;
  const lastMine = [...messages].reverse().find((m) => m.senderId === userId && !m.pending);
  const seen = Boolean(partnerId && lastMine?.sentAt && new Date(lastMine.sentAt).getTime() <= theirRead);
  const typingIds = (typingUsers ?? []).map((u: { userId?: string } | string) => (typeof u === 'string' ? u : u.userId)).filter((u): u is string => Boolean(u) && u !== userId);
  // One-to-one: always dress the header in the other player's banner, custom colours, frame, name colour and title.
  const fetchedLooks = useLooks(partnerId ?? null);
  const looks = useMemo<PlayerLooks | null>(() => {
    if (!partnerId) return null;
    if (!fetchedLooks && !partnerLooks) return null;
    return {
      photo: fetchedLooks?.photo ?? partnerLooks?.photo ?? null,
      frame: fetchedLooks?.frame ?? partnerLooks?.frame ?? 'none',
      frameColors: fetchedLooks?.frameColors !== undefined ? fetchedLooks.frameColors : partnerLooks?.frameColors ?? null,
      ink: fetchedLooks?.ink ?? partnerLooks?.ink ?? 'plain',
      title: fetchedLooks?.title ?? partnerLooks?.title ?? 'none',
      banner: fetchedLooks?.banner ?? partnerLooks?.banner ?? 'none',
      bannerColors: fetchedLooks?.bannerColors !== undefined ? fetchedLooks.bannerColors : partnerLooks?.bannerColors ?? null,
      paper: fetchedLooks?.paper ?? partnerLooks?.paper,
    };
  }, [fetchedLooks, partnerId, partnerLooks]);

  const dressed = Boolean(partnerId);
  const bannerPattern = looks?.banner && looks.banner !== 'none' ? looks.banner : 'plain';
  const bannerColors = dressed ? resolvePatternColors('banner', bannerPattern, looks?.bannerColors) : null;
  const titleCls = cn('block truncate leading-tight', dressed ? 'font-display font-extrabold' : 'font-bold', keyboardOpen ? 'text-[0.95rem]' : dressed ? 'text-lg' : 'text-base');

  // Always show *my* equipped board paper as the chat background.
  const myPaper = equipped?.paper ?? DEFAULT_EQUIPPED.paper;
  const myBoard = myPaper && myPaper !== 'plain' ? myPaper : null;

  // Fallback avatar in 1-to-1 chats if the caller didn't supply a custom avatar node (e.g. in-game ChatDock).
  const resolvedAvatar =
    avatar ??
    (partnerId ? (
      <ProfileFrame
        uid={partnerId}
        name={names?.[partnerId] ?? (typeof title === 'string' ? title : undefined)}
        src={looks?.photo ?? undefined}
        frame={looks?.frame && looks.frame !== 'none' ? looks.frame : undefined}
        colors={looks?.frameColors}
        size={42}
      />
    ) : null);

  return (
    <PairProvider other={partnerId}>
    <div className={cn('flex h-full min-h-0 flex-1 flex-col bg-paper', className)}>
      <header
        className={cn(
          'relative flex shrink-0 items-center gap-2 border-b-2 border-ink px-2 transition-[padding] duration-150',
          keyboardOpen ? 'py-1.5' : dressed ? 'py-3' : 'py-2.5'
        )}
      >
        {/* Their SVG banner in custom two-ink colours, clipped cleanly behind the header so menus can still hang outside */}
        {dressed && bannerColors && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <BannerArt pattern={bannerPattern} c1={bannerColors.c1} c2={bannerColors.c2} />
          </span>
        )}
        {onBack && (
          <button type="button" onClick={onBack} className={cn('relative grid h-10 w-10 shrink-0 place-items-center rounded-md', dressed ? 'border-2 border-ink bg-paper/95 shadow-print-sm' : 'hover:bg-ink/[0.06]')} aria-label={backLabel}>
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className={cn('relative flex min-w-0 flex-1 items-center gap-2.5', !onBack && 'pl-2')}>
          {resolvedAvatar && <span className={cn('relative shrink-0 rounded-full transition-transform duration-150', dressed && 'bg-paper p-0.5 ring-2 ring-ink shadow-print-sm', keyboardOpen && 'max-sm:origin-left max-sm:scale-[0.82]')}>{resolvedAvatar}</span>}
          <span className={cn('min-w-0', dressed && 'relative max-w-full rounded-lg border-2 border-ink bg-paper/95 px-2.5 py-1 shadow-print-sm')}>
            {titleAs ? titleAs(<NameInk ink={looks?.ink}>{title}</NameInk>, titleCls) : <span className={titleCls}><NameInk ink={looks?.ink}>{title}</NameInk></span>}
            {looks?.title && looks.title !== 'none' && !keyboardOpen && <TitleLine title={looks.title} className="truncate" />}
            {subtitle && <span className={cn('block truncate text-xs', keyboardOpen && 'max-sm:hidden')}>{typingIds.length ? <span className="text-pink">{typingIds.length > 1 ? 'several typing…' : names && !partnerId ? `${nameOf(typingIds[0])} is typing…` : 'typing…'}</span> : subtitle}</span>}
          </span>
        </div>
        {actions && <span className="relative flex shrink-0 items-center gap-1">{actions}</span>}
        {overlay}
      </header>
      {partnerId && <RivalryStrip otherName={names?.[partnerId] ?? 'Them'} hidden={keyboardOpen} />}

      <div className="relative isolate min-h-0 flex-1">
        {/* Your equipped board paper as the chat backdrop, softened so messages stay crisp and readable */}
        {myBoard && <span aria-hidden className={cn('pointer-events-none opacity-80', `paper-swatch-${myBoard}`)} style={{ position: 'absolute', inset: 0, zIndex: -1 }} />}
        <div ref={listRef} onScroll={onScroll} className="h-full overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-3" aria-live="polite">
          <div ref={contentRef}>
          {status === 'loading' && <p className="py-10 text-center text-sm text-ink-soft">Loading…</p>}
          {status === 'error' && <p className="py-10 text-center text-sm text-tomato">{error ?? 'Chat unavailable'}</p>}
          {status === 'ready' && messages.length === 0 && (emptyState ?? <p className="py-10 text-center text-sm text-ink-soft">No messages yet. Say hi.</p>)}
          {messages.map((m, i) => {
            const mine = m.senderId === userId;
            const at = m.sentAt ? new Date(m.sentAt) : null;
            const day = at ? dayLabel(at) : '';
            const prev = messages[i - 1];
            const next = messages[i + 1];
            const prevDay = prev?.sentAt ? dayLabel(new Date(prev.sentAt)) : '';
            const showDay = Boolean(day) && day !== prevDay;
            const grouped = Boolean(prev && prev.senderId === m.senderId && !showDay && i !== firstNew);
            const lastInRun = !next || next.senderId !== m.senderId;
            return (
              <div key={m.clientMessageId ?? m.id ?? i} data-mid={m.id}>
                {showDay && <p className="my-3 text-center text-[0.7rem] font-semibold text-ink-soft">{day}</p>}
                {i === firstNew && (
                  <p className="my-3 flex items-center gap-2 text-[0.7rem] font-bold text-pink" role="separator">
                    <span className="h-px flex-1 bg-pink" /> New <span className="h-px flex-1 bg-pink" />
                  </p>
                )}
                {!mine && !grouped && names && !partnerId && <p className="mb-0.5 ml-1 mt-3 text-[0.7rem] font-bold text-ink-soft">{nameOf(m.senderId)}</p>}
                <Bubble
                  m={m}
                  mine={mine}
                  grouped={grouped || Boolean(names && !partnerId && !mine && !grouped)}
                  lastInRun={lastInRun}
                  me={userId}
                  nameOf={nameOf}
                  menuOpen={menuFor === (m.id ?? m.clientMessageId)}
                  onMenu={(open) => setMenuFor(open ? (m.id ?? m.clientMessageId ?? null) : null)}
                  onReact={(e) => react(m, e)}
                  onReply={() => reply(m)}
                  onCopy={() => void copy(m)}
                  onSaveSticker={
                    m.media?.kind === 'sticker' && !m.pending && !m.failed
                      ? () => void saveSticker(m.media as ChatStickerMediaPayload)
                      : undefined
                  }
                  savingSticker={m.media?.kind === 'sticker' && savingStickerId === m.media.stickerId}
                  onJumpTo={jumpTo}
                  onJoinLink={onJoinLink}
                />
              </div>
            );
          })}
          {lastMine && seen && <p className="mt-1 text-right text-[0.7rem] text-ink-soft">Seen</p>}
          {typingIds.length > 0 && (
            <div className="mt-2 inline-flex gap-1 rounded-full border-2 border-ink/20 bg-card px-3 py-2" aria-label="Typing">
              {[0, 1, 2].map((d) => (
                <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-soft" style={{ animationDelay: `${d * 120}ms` }} />
              ))}
            </div>
          )}
          </div>
        </div>
        {below > 0 && (
          <button
            type="button"
            onClick={() => toBottom(true)}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 animate-press-in rounded-full border-2 border-ink bg-ink px-3 py-1.5 text-xs font-bold text-paper shadow-print-sm"
          >
            <ArrowDown className="mr-1 inline h-3.5 w-3.5" />
            {below} new
          </button>
        )}
      </div>

      {replyTo && (
        <div className="flex shrink-0 items-center gap-2 border-t-2 border-ink bg-paper-sunk px-3 py-1.5 text-sm">
          <Reply className="h-4 w-4 shrink-0 text-ink-soft" />
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold">{nameOf(replyTo.senderId)}: </span>
            <span className="text-ink-soft">
              {replyTo.text || (replyTo.media?.kind === 'gif' ? 'GIF' : replyTo.media?.kind === 'sticker' ? 'Sticker' : '')}
            </span>
          </span>
          <button type="button" onClick={() => setReplyTo(null)} onPointerDown={(e) => e.preventDefault()} className="grid h-8 w-8 place-items-center rounded hover:bg-ink/10" aria-label="Cancel reply">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {mediaOpen && status === 'ready' && !disabled && (
        <MediaPicker
          chatId={chatId}
          isTemporary={isTemporary}
          onSelectMedia={sendMedia}
          onClose={() => setMediaOpen(false)}
        />
      )}
      <form
        className={cn(
          'flex shrink-0 items-end gap-2 px-2.5 pt-2',
          keyboardOpen ? 'pb-2' : 'pb-[max(env(safe-area-inset-bottom),0.6rem)]',
          !replyTo && !mediaOpen && 'border-t-2 border-ink',
          mediaOpen && 'border-t-2 border-ink'
        )}
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <button
          type="button"
          disabled={status !== 'ready' || disabled}
          onClick={() => {
            const next = !mediaOpen;
            setMediaOpen(next);
            if (next) inputRef.current?.blur();
            playSound('tap');
          }}
          aria-label={mediaOpen ? 'Close stickers and GIFs' : 'Stickers and GIFs'}
          aria-expanded={mediaOpen}
          className={cn(
            'btn-press h-11 w-11 shrink-0 rounded-full [--press:2px] disabled:opacity-40',
            mediaOpen ? 'bg-sun text-on-sun' : 'bg-card text-ink'
          )}
        >
          <SmilePlus className="h-5 w-5" />
        </button>
        {partnerId && !isTemporary && rewardsAvailable && (
          <button
            type="button"
            disabled={status !== 'ready' || disabled}
            onClick={() => {
              setMediaOpen(false);
              inputRef.current?.blur();
              playSound('pop_tap');
              setGiftOpen(true);
            }}
            aria-label="Gift a style pack"
            title="Gift a style pack"
            className="btn-press h-11 w-11 shrink-0 rounded-full bg-pink/15 text-pink hover:bg-pink hover:text-on-pink [--press:2px] disabled:opacity-40"
          >
            <Gift className="h-5 w-5" />
          </button>
        )}
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            sendTyping?.(e.target.value.length > 0);
            resize(e.target);
          }}
          onPaste={(e) => {
            void handleComposerPaste(e);
          }}
          onKeyDown={(e) => {
            // Enter sends on keyboards with a real Enter; phones use the Send key.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) {
              e.preventDefault();
              void send();
            } else if (e.key === 'Escape' && mediaOpen) {
              setMediaOpen(false);
            } else if (e.key === 'Escape' && replyTo) setReplyTo(null);
          }}
          onFocus={() => {
            setMediaOpen(false);
            // Once the keyboard has finished opening, show the latest message.
            if (stick.current) window.setTimeout(() => { if (stick.current) toBottom(); }, 280);
          }}
          rows={1}
          maxLength={1000}
          placeholder={disabled ? (disabledNote ?? 'Chat is closed') : replyTo ? 'Reply' : (placeholder ?? 'Message')}
          aria-label="Message"
          enterKeyHint="send"
          autoComplete="off"
          autoCorrect="on"
          spellCheck
          disabled={status !== 'ready' || disabled}
          className="min-h-11 min-w-0 flex-1 resize-none rounded-[1.4rem] border-2 border-ink bg-card px-4 py-2.5 text-base leading-snug outline-none focus-visible:border-cobalt disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!text.trim() || status !== 'ready' || disabled}
          // Keep the keyboard up after sending, like a messages app.
          onPointerDown={(e) => e.preventDefault()}
          className="btn-press h-11 w-11 shrink-0 rounded-full bg-cobalt text-on-cobalt [--press:3px] disabled:opacity-40"
          aria-label="Send"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
      <StickerSheetFullDialog
        target={fullStickerTarget}
        onClose={() => setFullStickerTarget(null)}
      />
      {partnerId && !isTemporary && rewardsAvailable && (
        <GiftPackDialog
          target={
            {
              mode: 'friend',
              friend: {
                userId: partnerId,
                username: names?.[partnerId] ?? (typeof title === 'string' ? title : null),
                photoURL: looks?.photo ?? null,
                frame: looks?.frame ?? null,
                frameColors: looks?.frameColors ?? null,
              },
            } satisfies GiftPackDialogTarget
          }
          open={giftOpen}
          onOpenChange={setGiftOpen}
          closeOnGift
        />
      )}
    </div>
    </PairProvider>
  );
}

/**
 * One message. Long-press, right-click, or the ⋯ button opens its actions:
 * a quick reaction, reply, or copy. Lobby and word-game links become live cards.
 */
function Bubble({
  m,
  mine,
  grouped,
  lastInRun,
  me,
  nameOf,
  menuOpen,
  onMenu,
  onReact,
  onReply,
  onCopy,
  onSaveSticker,
  savingSticker,
  onJumpTo,
  onJoinLink,
}: {
  m: ChatMessage;
  mine: boolean;
  grouped: boolean;
  lastInRun: boolean;
  me: string | null;
  nameOf: (id: string | null | undefined) => string;
  menuOpen: boolean;
  onMenu: (open: boolean) => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onCopy: () => void;
  onSaveSticker?: () => void;
  savingSticker?: boolean;
  onJumpTo: (id?: string) => void;
  onJoinLink?: (href: string) => void;
}) {
  const press = useRef<number | null>(null);
  const textStr = typeof m.text === 'string' ? m.text : '';
  const lobby = textStr.match(LOBBY_LINK);
  const play = textStr.match(PLAY_LINK);
  const time = m.sentAt ? new Date(m.sentAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
  const reactions = Object.entries(m.reactions ?? {}) as [string, string][];
  const counts = reactions.reduce<Record<string, { n: number; mine: boolean }>>((acc, [uid, e]) => {
    acc[e] = { n: (acc[e]?.n ?? 0) + 1, mine: (acc[e]?.mine ?? false) || uid === me };
    return acc;
  }, {});
  const pressProps = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      press.current = window.setTimeout(() => {
        navigator.vibrate?.(8);
        onMenu(true);
      }, 450);
    },
    onPointerUp: () => press.current && window.clearTimeout(press.current),
    onPointerLeave: () => press.current && window.clearTimeout(press.current),
    onPointerMove: () => press.current && window.clearTimeout(press.current),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      onMenu(true);
    },
  };
  const go = (href: string) => (onJoinLink ? onJoinLink(href) : (window.location.href = href));

  let body: ReactNode;
  if (m.gift)
    body = <GiftChatCard gift={m.gift} mine={mine} onOpen={go} />;
  else if (m.media)
    body = (
      <ChatMediaBubble
        media={m.media}
        caption={textStr || undefined}
        mine={mine}
        pending={m.pending}
        failed={m.failed}
        replyTo={m.replyTo}
        nameOf={nameOf}
        onJumpTo={onJumpTo}
      />
    );
  else if (play)
    body = (
      <div className="my-1.5 max-w-full">
        <PlayChatCard id={play[1]} mine={mine} onOpen={go} />
      </div>
    );
  else if (lobby) {
    const href = `/lobby/${lobby[2]}${lobby[4] ? `?passcode=${lobby[4]}` : ''}`;
    const cm = MODE_META.classic;
    body = (
      <div className="my-1.5 w-64 max-w-full overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print-sm">
        <div className={cn('flex min-h-[3.4rem] items-center gap-2 border-b-2 border-ink px-3 py-2', cm.band)}>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 font-display text-base font-black leading-tight">
              <cm.Icon className="h-4 w-4 shrink-0" /> Classic
            </span>
            <span className="text-[0.72rem] font-bold opacity-90">{lobby[4] ? 'Private table' : 'Open table'}</span>
          </span>
          <ModeArt mode="classic" className="shrink-0 origin-right -rotate-3 scale-[0.7]" />
        </div>
        <div className="p-3">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            {mine ? 'You set up a table' : 'You’re invited to a table'}
            {lobby[4] && <span className="numeral rounded-md border-2 border-dashed border-ink px-1.5 font-mono text-xs font-black tracking-widest">{lobby[4]}</span>}
          </p>
          <button type="button" onClick={() => go(href)} className={cn('btn-press mt-2.5 h-9 w-full text-sm [--press:3px]', mine ? 'bg-paper' : cm.band)}>
            {mine ? 'Open the lobby' : 'Join'}
          </button>
        </div>
      </div>
    );
  } else
    body = (
      <div
        className={cn(
          'max-w-full select-text whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[0.97rem] leading-snug [-webkit-touch-callout:none] [overflow-wrap:anywhere]',
          mine ? 'bg-cobalt text-on-cobalt' : 'border-2 border-ink bg-card',
          mine ? (lastInRun ? 'rounded-br-md' : '') : lastInRun ? 'rounded-bl-md' : '',
          m.pending && 'opacity-60',
          m.failed && 'border-2 border-tomato'
        )}
      >
        {m.replyTo && (
          <button
            type="button"
            onClick={() => onJumpTo(m.replyTo?.id)}
            className={cn('mb-1.5 block w-full select-none truncate rounded border-l-[3px] px-2 py-1 text-left text-xs', mine ? 'border-on-cobalt/60 bg-black/10' : 'border-ink/50 bg-ink/[0.05]')}
          >
            <span className="font-bold">{nameOf(m.replyTo.senderId)}</span> {m.replyTo.text}
          </button>
        )}
        {m.text}
        {m.failed && <span className="mt-1 block text-xs text-tomato">Not sent</span>}
      </div>
    );

  return (
    <div className={cn('group relative flex flex-col', mine ? 'items-end' : 'items-start', grouped ? 'mt-0.5' : 'mt-3')}>
      <div className={cn('flex max-w-[84%] items-center gap-1', mine && 'flex-row-reverse')}>
        <div {...pressProps} className="min-w-0 max-w-full [-webkit-touch-callout:none]" title={time}>
          {body}
        </div>
        {m.id && !m.pending && (
          <div className="flex shrink-0 items-center gap-0.5">
            {onSaveSticker && (
              <button
                type="button"
                onClick={onSaveSticker}
                disabled={savingSticker}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-soft opacity-0 transition-opacity hover:bg-ink/10 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 disabled:opacity-60"
                aria-label="Save sticker"
                title="Save to sticker sheet"
              >
                {savingSticker ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BookmarkPlus className="h-4 w-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => onMenu(!menuOpen)}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-soft opacity-0 transition-opacity hover:bg-ink/10 focus-visible:opacity-100 group-hover:opacity-100"
              aria-label="Message actions"
              aria-expanded={menuOpen}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {reactions.length > 0 && (
        <div className={cn('-mt-1.5 flex gap-1', mine ? 'mr-2' : 'ml-2')}>
          {Object.entries(counts).map(([e, c]) => (
            <button
              key={e}
              type="button"
              onClick={() => onReact(e)}
              className={cn('relative z-[1] rounded-full border-[1.5px] px-1.5 text-xs leading-5', c.mine ? 'border-ink bg-sun text-on-sun' : 'border-ink/40 bg-card')}
              aria-label={`${e} ${c.n}${c.mine ? ', yours. Tap to remove' : ''}`}
            >
              {e}
              {c.n > 1 && <span className="ml-0.5 font-bold">{c.n}</span>}
            </button>
          ))}
        </div>
      )}

      {lastInRun && time && <span className="mt-0.5 px-1 text-[0.65rem] text-ink-soft">{time}</span>}

      {menuOpen && (
        <div className={cn('z-10 mt-1 flex animate-press-in items-center gap-0.5 rounded-full border-2 border-ink bg-paper p-1 shadow-print-sm', mine ? 'self-end' : 'self-start')} role="menu">
          {QUICK_REACTIONS.map((e) => (
            <button key={e} type="button" role="menuitem" onClick={() => onReact(e)} className="grid h-9 w-9 place-items-center rounded-full text-lg transition-transform hover:scale-125" aria-label={`React ${e}`}>
              {e}
            </button>
          ))}
          <span className="mx-0.5 h-6 w-px bg-ink/20" />
          <button type="button" role="menuitem" onClick={onReply} className="grid h-9 w-9 place-items-center rounded-full hover:bg-ink/10" aria-label="Reply">
            <Reply className="h-4 w-4" />
          </button>
          {onSaveSticker && (
            <button
              type="button"
              role="menuitem"
              onClick={onSaveSticker}
              disabled={savingSticker}
              className="grid h-9 w-9 place-items-center rounded-full hover:bg-ink/10 disabled:opacity-50"
              aria-label="Save sticker"
              title="Save to sticker sheet"
            >
              {savingSticker ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookmarkPlus className="h-4 w-4" />}
            </button>
          )}
          {!m.gift && !play && !lobby && Boolean(textStr) && (
            <button type="button" role="menuitem" onClick={onCopy} className="grid h-9 w-9 place-items-center rounded-full hover:bg-ink/10" aria-label="Copy">
              <Copy className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
