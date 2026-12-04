'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Loader2, Plus, Scissors, Search, Sparkles, Sticker, Trash2, X } from 'lucide-react';

import { STICKER_DELETED_EVENT, STICKER_SAVED_EVENT } from '@/components/chat/chat-media';
import { StickerCutterModal } from '@/components/chat/sticker-cutter-modal';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { socialDelete, socialGet, socialPost, SocialClientError } from '@/lib/social-client';
import {
  compressStickerBlob,
  compressStickerUrl,
  extractStickerFromClipboard,
  type CompressedSticker,
} from '@/lib/sticker-image';
import type { ChatMediaPayload } from '@/types/chat';
import { cn } from '@/lib/utils';

type SavedSticker = {
  id: string;
  url: string;
  width: number;
  height: number;
  createdAt: string | null;
};

type GifItem = {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width: number;
  height: number;
};

const QUICK_GIF_TAGS = [
  { label: 'Trending', q: '' },
  { label: 'GG', q: 'gg victory' },
  { label: 'Genius', q: 'big brain genius' },
  { label: 'Panic', q: 'panic sweating' },
  { label: 'Oof', q: 'oof fail' },
  { label: 'Celebrate', q: 'celebration dance' },
  { label: 'Mind blown', q: 'mind blown' },
];

type TabKey = 'stickers' | 'gifs';

/**
 * Interactive contenteditable paste zone that unlocks the native iPhone
 * emoji/Memoji/Genmoji/Photo sticker drawer without turning the main chat
 * composer into contenteditable. Also handles desktop image paste (⌘V/Ctrl+V).
 */
function StickerPasteBox({
  label,
  hint,
  busy,
  disabled,
  compact,
  accent = 'paper',
  onCapture,
}: {
  label: string;
  hint: string;
  busy?: boolean;
  disabled?: boolean;
  compact?: boolean;
  accent?: 'paper' | 'sun';
  onCapture: (compressed: CompressedSticker) => Promise<void> | void;
}) {
  const { toast } = useToast();
  const boxRef = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const [processing, setProcessing] = useState(false);
  const capturingRef = useRef(false);

  const clearEditable = useCallback(() => {
    const el = boxRef.current;
    if (el && (el.childNodes.length > 0 || el.textContent)) {
      el.innerHTML = '';
    }
  }, []);

  const handleCompressed = useCallback(
    async (task: () => Promise<CompressedSticker>) => {
      if (capturingRef.current) return;
      capturingRef.current = true;
      setProcessing(true);
      try {
        const compressed = await task();
        clearEditable();
        boxRef.current?.blur();
        await onCapture(compressed);
      } catch (err) {
        clearEditable();
        toast({
          variant: 'destructive',
          title: 'Could not read sticker',
          description: err instanceof Error ? err.message : 'Try picking another sticker.',
        });
      } finally {
        setProcessing(false);
        capturingRef.current = false;
      }
    },
    [clearEditable, onCapture, toast]
  );

  // Fallback for iOS Safari versions that inject an <img> directly into contenteditable
  // when a user taps a Memoji/Genmoji/Cutout sticker without populating clipboardData.
  const inspectInjectedDom = useCallback(() => {
    const el = boxRef.current;
    if (!el || capturingRef.current) return;
    const img = el.querySelector('img');
    if (img) {
      const src = img.getAttribute('src') || img.currentSrc;
      if (src) {
        void handleCompressed(() => compressStickerUrl(src));
        return;
      }
    }
    // Strip stray text so only sticker images are accepted here.
    if (el.textContent && el.textContent.trim().length > 0) {
      clearEditable();
      toast({
        title: 'Stickers only here',
        description: 'Open your iPhone emoji keyboard and tap a Memoji, cutout, or Genmoji sticker.',
      });
    }
  }, [clearEditable, handleCompressed, toast]);

  const isBusy = Boolean(busy || processing);

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border-2 border-dashed transition-colors',
        accent === 'sun'
          ? 'border-ink bg-sun/20'
          : 'border-ink/45 bg-paper hover:border-ink',
        focused && 'border-solid border-cobalt bg-cobalt/[0.07] ring-2 ring-cobalt/25',
        disabled && 'pointer-events-none opacity-55',
        compact ? 'aspect-square' : 'w-full'
      )}
    >
      {/* Visual overlay — pointer-events-none so taps focus the contenteditable directly */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none flex h-full w-full flex-col items-center justify-center text-center',
          compact ? 'gap-1 p-1.5' : 'flex-row gap-2.5 px-3 py-2.5 text-left'
        )}
      >
        <span
          className={cn(
            'grid shrink-0 place-items-center rounded-lg border-2 border-ink shadow-print-sm',
            accent === 'sun' ? 'bg-sun text-on-sun' : 'bg-card text-ink',
            compact ? 'h-8 w-8' : 'h-9 w-9'
          )}
        >
          {isBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : accent === 'sun' ? (
            <Sparkles className="h-4 w-4" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
        </span>
        <span className={cn('min-w-0', !compact && 'flex-1')}>
          <span
            className={cn(
              'block font-display font-extrabold leading-tight text-ink',
              compact ? 'text-[0.68rem]' : 'text-xs'
            )}
          >
            {isBusy ? 'Squishing…' : focused ? 'Now tap a sticker' : label}
          </span>
          {!compact && (
            <span className="mt-0.5 block text-[0.7rem] leading-snug text-ink-soft">
              {focused
                ? 'Pick one from your iPhone sticker keyboard or press ⌘V'
                : hint}
            </span>
          )}
        </span>
      </div>

      {/* Actual contenteditable surface (16px font prevents iOS zoom on focus) */}
      <div
        ref={boxRef}
        contentEditable={!disabled && !isBusy}
        suppressContentEditableWarning
        role="textbox"
        aria-label={label}
        aria-multiline="false"
        tabIndex={disabled ? -1 : 0}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          clearEditable();
        }}
        onPaste={(e) => {
          const extracted = extractStickerFromClipboard(e.clipboardData);
          if (extracted) {
            e.preventDefault();
            if (extracted.kind === 'blob') {
              void handleCompressed(() => compressStickerBlob(extracted.blob));
            } else {
              void handleCompressed(() => compressStickerUrl(extracted.src));
            }
            return;
          }
          // Let Safari finish inserting if it's an inline adaptive glyph/image, then inspect.
          window.setTimeout(inspectInjectedDom, 30);
        }}
        onInput={() => {
          window.setTimeout(inspectInjectedDom, 20);
        }}
        className="absolute inset-0 cursor-pointer text-base text-transparent caret-transparent outline-none selection:bg-transparent [&_img]:opacity-0"
      />
    </div>
  );
}

export function MediaPicker({
  chatId,
  isTemporary,
  onSelectMedia,
  onClose,
}: {
  chatId: string | null;
  isTemporary: boolean;
  onSelectMedia: (media: ChatMediaPayload) => Promise<void> | void;
  onClose: () => void;
}) {
  const { playSound } = useSound();
  const { toast } = useToast();
  const tabBaseId = useId();

  const [tab, setTab] = useState<TabKey>('stickers');

  // Stickers state
  const [stickers, setStickers] = useState<SavedSticker[]>([]);
  const [maxStickers, setMaxStickers] = useState(16);
  const [isGuest, setIsGuest] = useState(false);
  const [stickersLoading, setStickersLoading] = useState(true);
  const [savingSticker, setSavingSticker] = useState(false);
  const [sendingEphemeral, setSendingEphemeral] = useState(false);
  const [manageMode, setManageMode] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cutTarget, setCutTarget] = useState<{ file: File; mode: 'save' | 'ephemeral' } | null>(null);
  const cutInputRef = useRef<HTMLInputElement>(null);
  const cutModeRef = useRef<'save' | 'ephemeral'>('save');

  const openCutPicker = (mode: 'save' | 'ephemeral') => {
    cutModeRef.current = mode;
    playSound('pop_tap');
    cutInputRef.current?.click();
  };

  // GIFs state
  const [gifQuery, setGifQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [gifs, setGifs] = useState<GifItem[]>([]);
  const [gifOffset, setGifOffset] = useState(0);
  const [gifsLoading, setGifsLoading] = useState(false);
  const [gifsLoadingMore, setGifsLoadingMore] = useState(false);
  const [giphyConfigured, setGiphyConfigured] = useState(true);
  const [giphyRateLimited, setGiphyRateLimited] = useState(false);
  const [gifError, setGifError] = useState<string | null>(null);
  const gifsFetchedRef = useRef(false);

  // Load saved sticker sheet
  useEffect(() => {
    let active = true;
    setStickersLoading(true);
    void socialGet<{ stickers: SavedSticker[]; max: number; guest?: boolean }>('/api/stickers')
      .then((res) => {
        if (!active) return;
        setStickers(res.stickers ?? []);
        setMaxStickers(res.max ?? 16);
        setIsGuest(Boolean(res.guest));
      })
      .catch(() => {
        if (!active) return;
        setStickers([]);
      })
      .finally(() => {
        if (active) setStickersLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Keep the open sticker sheet in sync when stickers are saved or replaced from a chat message.
  useEffect(() => {
    const onSaved = (event: Event) => {
      const detail = (event as CustomEvent<{ sticker?: SavedSticker; removedIds?: string[] }>).detail;
      const removed = new Set(detail?.removedIds ?? []);
      const added = detail?.sticker;
      if (!added && removed.size === 0) return;
      setStickers((prev) => {
        const filtered = removed.size > 0 ? prev.filter((item) => !removed.has(item.id)) : prev;
        if (!added || filtered.some((item) => item.id === added.id)) return filtered;
        return [added, ...filtered];
      });
    };
    window.addEventListener(STICKER_SAVED_EVENT, onSaved);
    return () => window.removeEventListener(STICKER_SAVED_EVENT, onSaved);
  }, []);

  // Debounce GIF search input to respect GIPHY quota
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(gifQuery.trim()), 380);
    return () => window.clearTimeout(timer);
  }, [gifQuery]);

  const fetchGifs = useCallback(async (q: string, offset = 0, append = false) => {
    if (append) setGifsLoadingMore(true);
    else setGifsLoading(true);
    setGifError(null);
    setGiphyRateLimited(false);

    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (offset > 0) params.set('offset', String(offset));
      const res = await socialGet<{
        configured: boolean;
        rateLimited?: boolean;
        items: GifItem[];
        nextOffset: number;
      }>(`/api/gifs?${params.toString()}`);

      setGiphyConfigured(res.configured !== false);
      if (res.rateLimited) {
        setGiphyRateLimited(true);
        return;
      }
      setGifs((prev) => {
        if (!append) return res.items ?? [];
        const seen = new Set(prev.map((item) => item.id));
        const next = (res.items ?? []).filter((item) => !seen.has(item.id));
        return [...prev, ...next];
      });
      setGifOffset(res.nextOffset ?? 0);
    } catch (err) {
      setGifError(err instanceof Error ? err.message : 'Could not load GIFs');
    } finally {
      setGifsLoading(false);
      setGifsLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (tab !== 'gifs') return;
    gifsFetchedRef.current = true;
    void fetchGifs(debouncedQuery, 0, false);
  }, [debouncedQuery, fetchGifs, tab]);

  // Turn off manage mode if user removes their last sticker
  useEffect(() => {
    if (stickers.length === 0 && manageMode) setManageMode(false);
  }, [manageMode, stickers.length]);

  const handleSaveToSheet = useCallback(
    async (compressed: CompressedSticker) => {
      setSavingSticker(true);
      try {
        const res = await socialPost<{ sticker: SavedSticker; duplicate?: boolean }>('/api/stickers', {
          image: compressed.dataUrl,
          width: compressed.width,
          height: compressed.height,
        });
        if (res.sticker) {
          setStickers((prev) => {
            const exists = prev.some((s) => s.id === res.sticker.id);
            return exists ? prev : [res.sticker, ...prev];
          });
          playSound('success_green');
          toast({
            title: res.duplicate ? 'Already on your sheet' : 'Sticker saved!',
            description: res.duplicate
              ? 'Tap it below to send.'
              : 'Tap any sticker on your sheet to send it.',
          });
        }
      } catch (err) {
        const message =
          err instanceof SocialClientError ? err.message : 'Could not save sticker right now.';
        toast({ variant: 'destructive', title: 'Could not save sticker', description: message });
      } finally {
        setSavingSticker(false);
      }
    },
    [playSound, toast]
  );

  const handleSendEphemeral = useCallback(
    async (compressed: CompressedSticker) => {
      if (!chatId) return;
      setSendingEphemeral(true);
      try {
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
          await onSelectMedia({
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
      } finally {
        setSendingEphemeral(false);
      }
    },
    [chatId, onSelectMedia, playSound, toast]
  );

  const handleDeleteSticker = useCallback(
    async (sticker: SavedSticker) => {
      setDeletingId(sticker.id);
      const snapshot = stickers;
      setStickers((prev) => prev.filter((item) => item.id !== sticker.id));
      playSound('tap');
      try {
        await socialDelete(`/api/stickers/${sticker.id}`);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent(STICKER_DELETED_EVENT, { detail: { stickerId: sticker.id } })
          );
        }
        toast({ title: 'Sticker peeled off' });
      } catch (err) {
        setStickers(snapshot);
        toast({
          variant: 'destructive',
          title: 'Could not remove sticker',
          description: err instanceof Error ? err.message : 'Try again.',
        });
      } finally {
        setDeletingId(null);
      }
    },
    [playSound, stickers, toast]
  );

  const handlePickSavedSticker = (sticker: SavedSticker) => {
    if (manageMode) return;
    playSound('pop_tap');
    void onSelectMedia({
      kind: 'sticker',
      stickerId: sticker.id,
      url: sticker.url,
      width: sticker.width,
      height: sticker.height,
    });
  };

  const handlePickGif = (gif: GifItem) => {
    playSound('pop_tap');
    void onSelectMedia({
      kind: 'gif',
      url: gif.url,
      previewUrl: gif.previewUrl,
      width: gif.width,
      height: gif.height,
      alt: gif.title,
      giphyId: gif.id,
    });
  };

  const atCap = stickers.length >= maxStickers;
  const stickersTabId = `${tabBaseId}-stickers`;
  const gifsTabId = `${tabBaseId}-gifs`;

  return (
    <section
      aria-label="Stickers and GIFs"
      className="flex h-[288px] min-h-[164px] max-h-[54%] shrink-0 flex-col border-t-2 border-ink bg-paper-raised"
    >
      {/* Top tab header — accessible tablist with non-color bottom ink indicator */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-ink bg-paper px-2.5 pt-1.5">
        <div
          role="tablist"
          aria-label="Media type"
          className="flex items-center gap-1"
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault();
              const next: TabKey = tab === 'stickers' ? 'gifs' : 'stickers';
              setTab(next);
              if (next === 'gifs') setManageMode(false);
              playSound('tap');
            }
          }}
        >
          <button
            id={stickersTabId}
            type="button"
            role="tab"
            aria-selected={tab === 'stickers'}
            onClick={() => {
              setTab('stickers');
              playSound('tap');
            }}
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-t-lg px-3 py-1.5 font-display text-sm font-extrabold transition-colors',
              tab === 'stickers'
                ? 'bg-paper-raised text-ink after:absolute after:inset-x-1 after:bottom-0 after:border-b-[3px] after:border-pink'
                : 'text-ink-soft hover:text-ink'
            )}
          >
            <Sticker className="h-4 w-4" />
            Stickers
            {!isGuest && (
              <span className="numeral rounded-full border border-ink/30 bg-card px-1.5 py-0.2 text-[0.65rem] font-bold text-ink-soft">
                {stickers.length}/{maxStickers}
              </span>
            )}
          </button>

          <button
            id={gifsTabId}
            type="button"
            role="tab"
            aria-selected={tab === 'gifs'}
            onClick={() => {
              setTab('gifs');
              setManageMode(false);
              playSound('tap');
            }}
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-t-lg px-3 py-1.5 font-display text-sm font-extrabold transition-colors',
              tab === 'gifs'
                ? 'bg-paper-raised text-ink after:absolute after:inset-x-1 after:bottom-0 after:border-b-[3px] after:border-cobalt'
                : 'text-ink-soft hover:text-ink'
            )}
          >
            <span className="rounded border-[1.5px] border-current px-1 text-[0.62rem] font-black leading-tight">
              GIF
            </span>
            GIFs
          </button>
        </div>

        <div className="flex items-center gap-1 pb-1">
          {tab === 'stickers' && !isGuest && stickers.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setManageMode((v) => !v);
                playSound('tap');
              }}
              className={cn(
                'rounded-full border-[1.5px] px-2.5 py-0.5 text-xs font-bold transition-colors',
                manageMode
                  ? 'border-ink bg-sun text-on-sun'
                  : 'border-ink/30 bg-card text-ink-soft hover:border-ink hover:text-ink'
              )}
            >
              {manageMode ? 'Done' : 'Manage'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="grid h-7 w-7 place-items-center rounded-full text-ink-soft hover:bg-ink/10 hover:text-ink"
            aria-label="Close media drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Stickers panel (strictly stickers only — no GIPHY) */}
      {tab === 'stickers' && (
        <div
          role="tabpanel"
          aria-labelledby={stickersTabId}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
        <div className="flex flex-col gap-3 p-3">
          {/* Temporary match chat: quick paste or cut a photo without saving to storage */}
          {isTemporary && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-extrabold text-ink">
                  Quick sticker for this match
                </span>
                <span className="rounded-full border border-ink/25 bg-sun/30 px-2 py-0.5 text-[0.65rem] font-bold text-ink">
                  not stored · vanishes after
                </span>
              </div>
              <div className="flex items-stretch gap-2">
                <div className="min-w-0 flex-1">
                  <StickerPasteBox
                    label="Paste a sticker for this game"
                    hint="Tap → iPhone emoji keyboard or ⌘V"
                    accent="sun"
                    busy={sendingEphemeral}
                    disabled={!chatId}
                    onCapture={handleSendEphemeral}
                  />
                </div>
                <button
                  type="button"
                  disabled={!chatId || sendingEphemeral}
                  onClick={() => openCutPicker('ephemeral')}
                  className="btn-press flex shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-pink px-3 text-on-pink [--press:2px] disabled:opacity-45"
                  aria-label="Cut a photo into a match sticker"
                >
                  <Scissors className="h-4 w-4" />
                  <span className="font-display text-[0.68rem] font-extrabold leading-none">Cut photo</span>
                </button>
              </div>
            </div>
          )}

          {/* Persistent sticker sheet (for signed-in users) */}
          {!isGuest ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-extrabold text-ink">
                  {isTemporary ? 'Your saved sticker sheet' : 'Your sticker sheet'}
                </span>
                <div className="flex items-center gap-1.5">
                  {!manageMode && !atCap && stickers.length > 0 && (
                    <button
                      type="button"
                      disabled={savingSticker}
                      onClick={() => openCutPicker('save')}
                      className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-pink px-2.5 py-0.5 text-[0.7rem] font-bold text-on-pink shadow-print-sm transition-transform active:translate-y-px"
                    >
                      <Scissors className="h-3 w-3" /> Cut photo
                    </button>
                  )}
                  <span className="text-[0.7rem] font-semibold text-ink-soft">
                    {manageMode
                      ? 'Tap a sticker to peel off'
                      : atCap
                        ? 'Sheet full'
                        : stickers.length > 0
                          ? 'Tap to send'
                          : 'Up to 16'}
                  </span>
                </div>
              </div>

              {atCap && !manageMode && (
                <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-ink/25 bg-sun/20 px-3 py-2 text-xs">
                  <span className="font-semibold text-ink">
                    All {maxStickers} spots are full.
                  </span>
                  <button
                    type="button"
                    onClick={() => setManageMode(true)}
                    className="shrink-0 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-0.5 font-bold text-ink shadow-print-sm"
                  >
                    Make room
                  </button>
                </div>
              )}

              {stickersLoading ? (
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="aspect-square animate-pulse rounded-xl border-2 border-ink/15 bg-paper-sunk/70"
                    />
                  ))}
                </div>
              ) : (
                <>
                  {stickers.length === 0 && !isTemporary && (
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        disabled={savingSticker}
                        onClick={() => openCutPicker('save')}
                        className="btn-press flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-pink px-4 text-sm text-on-pink [--press:3px]"
                      >
                        <Scissors className="h-4 w-4" />
                        Cut a photo into a sticker
                      </button>
                      <StickerPasteBox
                        label="Or paste from keyboard"
                        hint="Tap here → iPhone sticker keyboard or press ⌘V. Saves up to 16."
                        busy={savingSticker}
                        onCapture={handleSaveToSheet}
                      />
                    </div>
                  )}

                  {(stickers.length > 0 || isTemporary) && (
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                      {/* Inline + Paste slot right on the sheet when under cap */}
                      {!manageMode && !atCap && (
                        <StickerPasteBox
                          label="Paste"
                          hint="Paste from keyboard"
                          compact
                          busy={savingSticker}
                          onCapture={handleSaveToSheet}
                        />
                      )}

                      {stickers.map((sticker) => {
                        const removing = deletingId === sticker.id;
                        return (
                          <div key={sticker.id} className="relative">
                            <button
                              type="button"
                              disabled={removing}
                              onClick={() =>
                                manageMode
                                  ? void handleDeleteSticker(sticker)
                                  : handlePickSavedSticker(sticker)
                              }
                              aria-label={manageMode ? 'Remove sticker' : 'Send sticker'}
                              className={cn(
                                'halftone group relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border-2 bg-paper p-2 transition-transform',
                                manageMode
                                  ? 'border-tomato/70 bg-tomato/[0.06] hover:scale-[0.98]'
                                  : 'border-ink/25 hover:-translate-y-0.5 hover:border-ink hover:shadow-print-sm active:translate-y-0'
                              )}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={sticker.url}
                                alt="Saved sticker"
                                width={96}
                                height={96}
                                loading="lazy"
                                decoding="async"
                                draggable={false}
                                className="h-full w-full object-contain drop-shadow-[0_1.5px_0_var(--shadow-ink)]"
                              />
                              {manageMode && (
                                <span
                                  aria-hidden
                                  className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full border-[1.5px] border-ink bg-tomato text-on-tomato shadow-print-sm"
                                >
                                  <Trash2 className="h-2.5 w-2.5" />
                                </span>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            !isTemporary && (
              <p className="py-6 text-center text-xs text-ink-soft">
                Sign in to save your own sticker sheet.
              </p>
            )
          )}
        </div>
        </div>
      )}

      {/* GIFs panel */}
      {tab === 'gifs' && (
        <div
          role="tabpanel"
          aria-labelledby={gifsTabId}
          className="flex min-h-0 flex-1 flex-col"
        >
        <div className="flex shrink-0 flex-col gap-2 border-b border-ink/15 bg-paper-raised px-3 py-2">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-ink-soft" />
            <input
              type="search"
              value={gifQuery}
              onChange={(e) => setGifQuery(e.target.value)}
              placeholder="Search GIPHY…"
              aria-label="Search GIFs"
              autoComplete="off"
              className="h-9 w-full rounded-full border-2 border-ink bg-card pl-9 pr-8 text-base text-ink outline-none placeholder:text-ink-soft/75 focus-visible:border-cobalt"
            />
            {gifQuery && (
              <button
                type="button"
                onClick={() => setGifQuery('')}
                className="absolute right-2 grid h-6 w-6 place-items-center rounded-full text-ink-soft hover:bg-ink/10 hover:text-ink"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {QUICK_GIF_TAGS.map((chip) => {
              const active = debouncedQuery.toLowerCase() === chip.q.toLowerCase();
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    setGifQuery(chip.q);
                    setDebouncedQuery(chip.q);
                    playSound('tap');
                  }}
                  className={cn(
                    'shrink-0 rounded-full border-[1.5px] px-2.5 py-0.5 text-xs font-bold transition-colors',
                    active
                      ? 'border-ink bg-cobalt text-on-cobalt shadow-print-sm'
                      : 'border-ink/25 bg-card text-ink-soft hover:border-ink hover:text-ink'
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2.5">
          {!giphyConfigured ? (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-ink/30 bg-paper p-4 text-center">
              <p className="font-display text-sm font-extrabold text-ink">GIPHY key needed</p>
              <p className="mt-1 max-w-xs text-xs text-ink-soft">
                Add <code className="rounded bg-paper-sunk px-1 py-0.5 font-code text-[0.7rem]">GIPHY_API_KEY</code> to{' '}
                <code className="rounded bg-paper-sunk px-1 py-0.5 font-code text-[0.7rem]">studio/.env.local</code> and restart the server to search GIFs.
              </p>
            </div>
          ) : giphyRateLimited ? (
            <div className="flex h-full flex-col items-center justify-center p-4 text-center">
              <p className="font-display text-sm font-bold text-ink">GIPHY is taking a breather</p>
              <p className="mt-1 text-xs text-ink-soft">Rate limit hit — try again in a minute.</p>
            </div>
          ) : gifError ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
              <p className="text-xs font-semibold text-tomato">{gifError}</p>
              <button
                type="button"
                onClick={() => void fetchGifs(debouncedQuery, 0, false)}
                className="btn-press h-8 bg-card px-3 text-xs [--press:2px]"
              >
                Retry
              </button>
            </div>
          ) : gifsLoading ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[4/3] animate-pulse rounded-xl border-2 border-ink/15 bg-paper-sunk/80"
                />
              ))}
            </div>
          ) : gifs.length === 0 ? (
            <p className="py-10 text-center text-xs font-semibold text-ink-soft">
              No GIFs found for &ldquo;{debouncedQuery}&rdquo;
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {gifs.map((gif) => (
                  <button
                    key={gif.id}
                    type="button"
                    onClick={() => handlePickGif(gif)}
                    aria-label={gif.title || 'Send GIF'}
                    className="group relative aspect-[4/3] overflow-hidden rounded-xl border-2 border-ink bg-paper-sunk text-left shadow-print-sm transition-transform hover:-translate-y-0.5 active:translate-y-0"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={gif.previewUrl}
                      alt={gif.title || 'GIF'}
                      width={gif.width}
                      height={gif.height}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>

              {gifOffset > 0 && (
                <div className="mt-2.5 flex justify-center">
                  <button
                    type="button"
                    disabled={gifsLoadingMore}
                    onClick={() => void fetchGifs(debouncedQuery, gifOffset, true)}
                    className="btn-press h-8 bg-card px-4 text-xs [--press:2px]"
                  >
                    {gifsLoadingMore ? 'Loading…' : 'Load more'}
                  </button>
                </div>
              )}

              <p className="mt-2.5 text-center text-[0.65rem] font-semibold tracking-wide text-ink-soft/75">
                Powered by GIPHY
              </p>
            </>
          )}
        </div>
        </div>
      )}
      {/* Hidden file picker for cutting a photo into a sticker */}
      <input
        ref={cutInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          if (!picked) return;
          if (!picked.type.startsWith('image/')) {
            toast({ variant: 'destructive', title: 'Pick an image file', description: 'JPEG, PNG, WebP or HEIC.' });
            return;
          }
          if (picked.size > 15 * 1024 * 1024) {
            toast({ variant: 'destructive', title: 'That photo is over 15 MB' });
            return;
          }
          setCutTarget({ file: picked, mode: cutModeRef.current });
        }}
      />

      <StickerCutterModal
        file={cutTarget?.file ?? null}
        onClose={() => setCutTarget(null)}
        actionLabel={cutTarget?.mode === 'ephemeral' ? 'Send for this match' : 'Save to sticker sheet'}
        onComplete={(compressed) =>
          cutTarget?.mode === 'ephemeral'
            ? handleSendEphemeral(compressed)
            : handleSaveToSheet(compressed)
        }
      />
    </section>
  );
}
