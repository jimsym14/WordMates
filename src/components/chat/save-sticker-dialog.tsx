'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2, Sticker, Trash2 } from 'lucide-react';

import { STICKER_DELETED_EVENT, STICKER_SAVED_EVENT } from '@/components/chat/chat-media';
import { PrintScroll } from '@/components/print-scroll';
import { useSound } from '@/components/sound-provider';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { socialGet, socialPost, SocialClientError } from '@/lib/social-client';
import { cn } from '@/lib/utils';
import type { ChatStickerMediaPayload } from '@/types/chat';

export type SavedStickerItem = {
  id: string;
  url: string;
  width: number;
  height: number;
  createdAt: string | null;
};

/**
 * Shown when a user tries to save a sticker from chat while their sticker sheet
 * is already at the cap. Lets them pick one or more existing stickers to peel
 * off and save the new one, or cancel without making changes.
 */
export function StickerSheetFullDialog({
  target,
  onClose,
}: {
  target: ChatStickerMediaPayload | null;
  onClose: () => void;
}) {
  const { playSound } = useSound();
  const { toast } = useToast();
  const [stickers, setStickers] = useState<SavedStickerItem[]>([]);
  const [maxStickers, setMaxStickers] = useState(16);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    let active = true;
    setLoading(true);
    setSelected(new Set());
    setError(null);
    void socialGet<{ stickers: SavedStickerItem[]; max: number }>('/api/stickers')
      .then((res) => {
        if (!active) return;
        setStickers(res.stickers ?? []);
        setMaxStickers(res.max ?? 16);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load your sticker sheet.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [target]);

  const toggle = (id: string) => {
    if (saving) return;
    playSound('tap');
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const needed = Math.max(0, stickers.length - maxStickers + 1);
  const ready = !loading && !saving && selected.size >= needed;

  const confirm = async () => {
    if (!target || !ready) return;
    setSaving(true);
    setError(null);
    try {
      const res = await socialPost<{
        sticker: SavedStickerItem;
        duplicate?: boolean;
        removedIds?: string[];
      }>('/api/stickers', {
        sourceStickerId: target.stickerId,
        ephemeral: Boolean(target.ephemeral),
        replaceIds: [...selected],
      });

      const removedIds = res.removedIds ?? [];
      if (typeof window !== 'undefined') {
        for (const id of removedIds) {
          window.dispatchEvent(new CustomEvent(STICKER_DELETED_EVENT, { detail: { stickerId: id } }));
        }
        if (res.sticker) {
          window.dispatchEvent(
            new CustomEvent(STICKER_SAVED_EVENT, {
              detail: { sticker: res.sticker, removedIds },
            })
          );
        }
      }

      playSound(res.duplicate ? 'pop_tap' : 'success_green');
      toast({
        title: res.duplicate ? 'Already on your sheet' : 'Sticker saved!',
        description: res.duplicate
          ? 'No stickers were removed — you already had this one.'
          : removedIds.length > 1
            ? `Peeled off ${removedIds.length} stickers and added the new one.`
            : 'Made room and added it to your sticker sheet.',
      });
      onClose();
    } catch (err) {
      const message =
        err instanceof SocialClientError ? err.message : 'Could not save sticker right now.';
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const afterCount = Math.max(0, stickers.length - selected.size + 1);

  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="flex max-h-[min(90dvh,40rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden p-0 [&>button:last-child]:z-20 [&>button:last-child]:border-2 [&>button:last-child]:border-ink">
        <div className="relative shrink-0 overflow-hidden border-b-2 border-ink bg-sun px-5 py-4 text-on-sun">
          <div className="flex items-center gap-3 pr-8">
            <span className="grid h-10 w-10 shrink-0 -rotate-3 place-items-center rounded-lg border-2 border-ink bg-paper text-ink shadow-print-sm">
              <Sticker className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="font-display text-lg font-extrabold leading-tight">
                Sticker sheet is full
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-xs font-semibold text-on-sun/85">
                Pick at least {Math.max(1, needed)} sticker{needed > 1 ? 's' : ''} to peel off, or cancel.
              </DialogDescription>
            </div>
          </div>
        </div>

        <PrintScroll contentClassName="space-y-4 px-5 py-4">
          {target && (
            <div className="flex items-center gap-3 rounded-xl border-2 border-ink bg-paper-sunk/70 px-3 py-2.5">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-lg border-2 border-ink bg-card p-1 shadow-print-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={target.url}
                  alt="Sticker to save"
                  className="h-full w-full object-contain"
                  draggable={false}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-extrabold leading-tight">Saving this sticker</p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {selected.size > 0
                    ? `Removing ${selected.size} — sheet will be ${afterCount}/${maxStickers}`
                    : `Sheet is at ${stickers.length}/${maxStickers}`}
                </p>
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-ink-soft">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading your stickers…
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Select stickers to remove">
              {stickers.map((s) => {
                const picked = selected.has(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={picked}
                    onClick={() => toggle(s.id)}
                    className={cn(
                      'group relative aspect-square rounded-xl border-2 p-1.5 transition-[transform,border-color,background-color] duration-100',
                      picked
                        ? 'scale-[0.96] border-tomato bg-tomato/15 shadow-none'
                        : 'border-ink/35 bg-card shadow-print-sm hover:-translate-y-0.5 hover:border-ink'
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={s.url}
                      alt="Saved sticker"
                      className={cn('h-full w-full object-contain transition-opacity', picked && 'opacity-55')}
                      draggable={false}
                    />
                    <span
                      aria-hidden
                      className={cn(
                        'absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full border-2 border-ink shadow-print-sm transition-transform',
                        picked
                          ? 'scale-100 bg-tomato text-on-tomato'
                          : 'scale-90 bg-paper text-ink-soft opacity-0 group-hover:opacity-100'
                      )}
                    >
                      {picked ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <Trash2 className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {error && <p className="text-sm font-semibold text-tomato">{error}</p>}
        </PrintScroll>

        <div className="flex shrink-0 gap-2.5 border-t-2 border-ink px-5 py-3.5 pb-safe">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="btn-press h-11 flex-1 bg-card text-sm [--press:3px] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => void confirm()}
            className="btn-press h-11 flex-[1.5] bg-tomato text-sm text-on-tomato [--press:3px] disabled:opacity-45"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Saving…
              </>
            ) : selected.size > 1 ? (
              `Remove ${selected.size} & save`
            ) : (
              'Remove & save'
            )}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
