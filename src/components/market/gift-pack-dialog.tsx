'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Coins, Gift, Heart, Loader2, Search, Sparkles } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PrintScroll } from '@/components/print-scroll';
import { ProfileFrame } from '@/components/profile-frame';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { CATALOG_BY_ID } from '@/lib/rewards/catalog';
import { PACK_BY_ID, type StylePack } from '@/lib/rewards/packs';
import type { PatternColors } from '@/lib/rewards/palettes';
import { socialGet, socialPost, SocialClientError } from '@/lib/social-client';
import { cn, NO_AUTOFILL } from '@/lib/utils';

type FriendGiftRow = {
  userId: string;
  username: string | null;
  displayName: string | null;
  photoURL: string | null;
  cosmetics: {
    frame?: string | null;
    frameColors?: PatternColors | null;
  } | null;
  ownedCount: number;
  totalCount: number;
  complete: boolean;
  giftable: boolean;
  giftPrice: number;
  rawPrice: number;
  giftItemCount: number;
};

type PackGiftRow = {
  id: string;
  name: string;
  tagline: string;
  secret: boolean;
  eventId: string | null;
  ownedCount: number;
  totalCount: number;
  complete: boolean;
  giftable: boolean;
  giftPrice: number;
  rawPrice: number;
  giftItemCount: number;
  isCoinPack: boolean;
};

type GiftResponse = {
  gift: {
    giftId: string;
    chatId: string;
    packId: string;
    packName: string;
    friendId: string;
    friendName: string;
    note: string;
    coinsPaid: number;
    isDevGift: boolean;
    itemCount: number;
  };
};

export type GiftPackDialogTarget =
  | { mode: 'pack'; pack: StylePack }
  | {
      mode: 'friend';
      friend: {
        userId: string;
        username?: string | null;
        displayName?: string | null;
        photoURL?: string | null;
        frame?: string | null;
        frameColors?: PatternColors | null;
      };
    };

const CUTE_NOTES = [
  'Thought this looked like you!',
  'Treat yourself ✨',
  'Let’s match styles!',
  'A little press gift for you',
];

const friendLabel = (f: { username?: string | null; displayName?: string | null }) =>
  f.username || f.displayName || 'Friend';

function packSwatches(packId: string): [string, string, string] {
  const pack = PACK_BY_ID.get(packId);
  const themeId = pack?.items.find((id) => id.startsWith('theme:'));
  const item = themeId ? CATALOG_BY_ID.get(themeId) : null;
  return [
    item?.swatch[0] ?? '#F2EFE6',
    item?.swatch[1] ?? '#1B2140',
    item?.swatch[2] ?? '#FF3E8A',
  ];
}

/**
 * Tactile gift composer modal:
 *  - Developers can gift ANY pack for free (0 coins).
 *  - Regular players can gift coin-buyable packs using real coins.
 *  - Includes a cute gift note that arrives on the wrapped parcel in the friend's chat.
 */
export function GiftPackDialog({
  target,
  open,
  onOpenChange,
  closeOnGift = false,
}: {
  target: GiftPackDialogTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When opened inside a friend's chat, auto-close after sending so they see the parcel land. */
  closeOnGift?: boolean;
}) {
  const { refresh } = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const { toast } = useToast();

  const [friends, setFriends] = useState<FriendGiftRow[] | null>(null);
  const [packs, setPacks] = useState<PackGiftRow[] | null>(null);
  const [isDev, setIsDev] = useState(false);
  const [senderCoins, setSenderCoins] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [note, setNote] = useState(CUTE_NOTES[0]);
  const [giftingId, setGiftingId] = useState<string | null>(null);
  const [justGifted, setJustGifted] = useState<Set<string>>(() => new Set());

  const load = useCallback(async () => {
    if (!target) return;
    setLoading(true);
    setError(null);
    try {
      if (target.mode === 'pack') {
        const res = await socialGet<{ friends: FriendGiftRow[]; isDev: boolean; senderCoins: number }>(
          `/api/rewards/gift-pack?pack=${encodeURIComponent(target.pack.id)}`
        );
        setFriends(res.friends ?? []);
        setPacks(null);
        setIsDev(Boolean(res.isDev));
        setSenderCoins(res.senderCoins ?? 0);
      } else {
        const res = await socialGet<{ packs: PackGiftRow[]; isDev: boolean; senderCoins: number }>(
          `/api/rewards/gift-pack?friend=${encodeURIComponent(target.friend.userId)}`
        );
        setPacks(res.packs ?? []);
        setFriends(null);
        setIsDev(Boolean(res.isDev));
        setSenderCoins(res.senderCoins ?? 0);
      }
    } catch (e) {
      setError(e instanceof SocialClientError ? e.message : 'Couldn’t load gift options');
    } finally {
      setLoading(false);
    }
  }, [target]);

  useEffect(() => {
    if (!open || !target) return;
    setQuery('');
    setNote(CUTE_NOTES[0]);
    setJustGifted(new Set());
    void load();
  }, [open, target, load]);

  const filteredFriends = useMemo(() => {
    if (!friends) return [];
    const q = query.trim().toLowerCase();
    const list = q
      ? friends.filter(
          (f) =>
            (f.username ?? '').toLowerCase().includes(q) ||
            (f.displayName ?? '').toLowerCase().includes(q)
        )
      : friends;
    return [...list].sort(
      (a, b) =>
        Number(!a.giftable) - Number(!b.giftable) ||
        Number(a.complete) - Number(b.complete) ||
        friendLabel(a).localeCompare(friendLabel(b))
    );
  }, [friends, query]);

  const filteredPacks = useMemo(() => {
    if (!packs) return [];
    const q = query.trim().toLowerCase();
    const list = q
      ? packs.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.tagline.toLowerCase().includes(q) ||
            p.id.toLowerCase().includes(q)
        )
      : packs;
    return [...list].sort(
      (a, b) => Number(!a.giftable) - Number(!b.giftable) || Number(a.complete) - Number(b.complete)
    );
  }, [packs, query]);

  const handleGift = async (friendId: string, packId: string, rowKey: string) => {
    if (giftingId) return;
    setGiftingId(rowKey);
    try {
      const { gift } = await socialPost<GiftResponse>('/api/rewards/gift-pack', {
        friendId,
        packId,
        note: note.trim(),
      });
      playSound('success_green');
      triggerHaptic('medium');
      setJustGifted((prev) => new Set(prev).add(rowKey));
      if (gift.coinsPaid > 0) {
        setSenderCoins((c) => Math.max(0, c - gift.coinsPaid));
        void refresh();
      }
      if (target?.mode === 'pack') {
        setFriends((prev) =>
          prev
            ? prev.map((f) =>
                f.userId === friendId
                  ? { ...f, giftable: false, complete: true, ownedCount: f.totalCount }
                  : f
              )
            : prev
        );
      } else {
        setPacks((prev) =>
          prev
            ? prev.map((p) =>
                p.id === packId
                  ? { ...p, giftable: false, complete: true, ownedCount: p.totalCount }
                  : p
              )
            : prev
        );
      }
      toast({
        title: `Gift wrapped for ${gift.friendName}!`,
        description: `Sent ${gift.packName} to your chat — they can unwrap it once to claim.`,
      });
      if (closeOnGift) {
        onOpenChange(false);
      }
    } catch (e) {
      playSound('cancel');
      toast({
        variant: 'destructive',
        title: e instanceof SocialClientError ? e.message : 'Couldn’t send gift',
      });
    } finally {
      setGiftingId(null);
    }
  };

  if (!target) return null;

  const showSearch = target.mode === 'friend' || (friends !== null && friends.length > 5);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(90dvh,44rem)] w-[calc(100vw-1rem)] max-w-md flex-col gap-0 overflow-hidden p-0">
        <DialogDescription className="sr-only">
          Send a wrapped style pack gift to a friend in chat
        </DialogDescription>

        {/* Header */}
        <header className="shrink-0 border-b-2 border-ink bg-paper-raised px-5 pb-3.5 pt-5">
          <div className="flex items-center justify-between gap-2 pr-8">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider shadow-print-sm',
                isDev ? 'bg-kelly text-on-kelly' : 'bg-pink text-on-pink'
              )}
            >
              <Gift className="h-3 w-3" />
              {isDev ? 'Dev Gift · Free' : 'Gift Parcel'}
            </span>
            {!isDev && (
              <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-xs font-black text-on-sun shadow-print-sm">
                <Coins className="h-3.5 w-3.5" />
                <span className="numeral">{senderCoins}</span>
              </span>
            )}
          </div>

          {target.mode === 'pack' ? (
            <div className="mt-2.5">
              <DialogTitle className="font-display text-2xl font-extrabold leading-tight">
                Gift {target.pack.name}
              </DialogTitle>
              <p className="mt-0.5 text-xs text-ink-soft">
                Arrives wrapped in your friend’s chat for them to unwrap once.
              </p>
            </div>
          ) : (
            <div className="mt-2.5 flex items-center gap-3">
              <ProfileFrame
                uid={target.friend.userId}
                name={friendLabel(target.friend)}
                src={target.friend.photoURL ?? undefined}
                frame={target.friend.frame ?? undefined}
                colors={target.friend.frameColors ?? undefined}
                size={42}
              />
              <div className="min-w-0">
                <DialogTitle className="truncate font-display text-2xl font-extrabold leading-tight">
                  Gift to {friendLabel(target.friend)}
                </DialogTitle>
                <p className="text-xs text-ink-soft">
                  {isDev
                    ? 'Every pack is free to gift from a developer account.'
                    : 'Coin packs are wrapped & sent right into your chat.'}
                </p>
              </div>
            </div>
          )}

          {/* Cute gift note card */}
          <div className="mt-3 rounded-lg border-2 border-dashed border-ink/40 bg-paper p-2.5">
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-ink-soft">
              <Heart className="h-3 w-3 fill-pink text-pink" />
              Gift tag note
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={160}
              placeholder="Write a cute note to open with…"
              name="wm-gift-note"
              {...NO_AUTOFILL}
              className="mt-1 h-9 w-full rounded-md border-2 border-ink bg-card px-2.5 text-sm italic outline-none focus-visible:ring-2 focus-visible:ring-pink"
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {CUTE_NOTES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setNote(preset);
                    playSound('tap');
                  }}
                  className={cn(
                    'rounded-full border px-2 py-0.5 text-[10px] font-bold transition-colors',
                    note === preset
                      ? 'border-ink bg-pink text-on-pink'
                      : 'border-ink/25 bg-card text-ink-soft hover:border-ink hover:text-ink'
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {showSearch && (
            <label className="relative mt-2.5 block">
              <span className="sr-only">
                {target.mode === 'pack' ? 'Filter friends' : 'Search packs'}
              </span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={target.mode === 'pack' ? 'Filter friends…' : 'Search packs…'}
                name="wm-gift-search"
                {...NO_AUTOFILL}
                className="h-9 w-full rounded-md border-2 border-ink bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              />
            </label>
          )}
        </header>

        {/* Scrollable list */}
        <PrintScroll contentClassName="px-3 py-3">
          {loading ? (
            <ul className="space-y-2" aria-busy>
              {Array.from({ length: 5 }, (_, i) => (
                <li
                  key={i}
                  className="flex items-center gap-3 rounded-md border-2 border-ink/15 bg-card p-2.5"
                >
                  <span className="h-10 w-10 animate-pulse rounded-full bg-ink/10" />
                  <span className="h-4 flex-1 animate-pulse rounded bg-ink/10" />
                  <span className="h-8 w-20 animate-pulse rounded bg-ink/10" />
                </li>
              ))}
            </ul>
          ) : error ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-tomato">{error}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="btn-press mt-3 h-9 bg-card px-4 text-xs [--press:2px]"
              >
                Try again
              </button>
            </div>
          ) : target.mode === 'pack' ? (
            filteredFriends.length === 0 ? (
              <p className="py-10 text-center text-sm text-ink-soft">
                {friends && friends.length > 0
                  ? 'No friends match that search.'
                  : 'No friends yet. Add a friend first to gift them packs.'}
              </p>
            ) : (
              <ul className="space-y-2">
                {filteredFriends.map((f) => {
                  const name = friendLabel(f);
                  const isBusy = giftingId === f.userId;
                  const giftedNow = justGifted.has(f.userId);
                  const canAfford = isDev || senderCoins >= f.giftPrice;
                  return (
                    <li
                      key={f.userId}
                      className="flex items-center gap-3 rounded-lg border-2 border-ink bg-card px-3 py-2.5 shadow-print-sm"
                    >
                      <ProfileFrame
                        uid={f.userId}
                        name={name}
                        src={f.photoURL ?? undefined}
                        frame={f.cosmetics?.frame ?? undefined}
                        colors={f.cosmetics?.frameColors ?? undefined}
                        size={40}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold leading-tight">{name}</p>
                        <p className="text-xs text-ink-soft">
                          {giftedNow
                            ? 'Sent to chat!'
                            : f.complete
                              ? 'Already owns full pack'
                              : !f.giftable
                                ? 'No coin pieces left'
                                : `${f.ownedCount}/${f.totalCount} owned · ${f.giftItemCount} to gift`}
                        </p>
                      </div>
                      {giftedNow || f.complete ? (
                        <span
                          className={cn(
                            'inline-flex h-8 shrink-0 items-center gap-1 rounded-full border-2 border-ink px-2.5 text-xs font-bold',
                            giftedNow ? 'bg-kelly text-on-kelly' : 'bg-paper text-ink-soft'
                          )}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {giftedNow ? 'Sent' : 'Owned'}
                        </span>
                      ) : !f.giftable ? (
                        <span className="inline-flex h-8 shrink-0 items-center rounded-full border border-ink/25 bg-paper px-2.5 text-[11px] font-bold text-ink-soft">
                          Locked
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(giftingId) || !canAfford}
                          onClick={() => void handleGift(f.userId, target.pack.id, f.userId)}
                          className={cn(
                            'btn-press h-9 shrink-0 px-3 text-xs [--press:2px] disabled:opacity-50',
                            isDev ? 'bg-kelly text-on-kelly' : 'bg-pink text-on-pink'
                          )}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Gift className="h-3.5 w-3.5" />
                          )}
                          {isBusy ? (
                            'Wrapping…'
                          ) : isDev ? (
                            'Gift · Free'
                          ) : !canAfford ? (
                            `Need ${f.giftPrice}¢`
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <span>{f.giftPrice}¢</span>
                              {f.rawPrice > f.giftPrice && (
                                <span className="text-[10px] line-through opacity-75">
                                  {f.rawPrice}¢
                                </span>
                              )}
                            </span>
                          )}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )
          ) : filteredPacks.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-soft">No packs match that search.</p>
          ) : (
            <ul className="space-y-2">
              {filteredPacks.map((p) => {
                const isBusy = giftingId === p.id;
                const giftedNow = justGifted.has(p.id);
                const canAfford = isDev || senderCoins >= p.giftPrice;
                const [swPaper, swInk, swAccent] = packSwatches(p.id);
                return (
                  <li
                    key={p.id}
                    className="flex items-center gap-2.5 rounded-lg border-2 border-ink bg-card px-3 py-2.5 shadow-print-sm"
                  >
                    {/* Mini aesthetic swatch */}
                    <span
                      aria-hidden
                      className="flex h-10 w-10 shrink-0 flex-col justify-between overflow-hidden rounded-md border-2 border-ink p-1 shadow-print-sm"
                      style={{ background: swPaper, color: swInk }}
                    >
                      <span className="font-display text-[11px] font-black leading-none">Aa</span>
                      <span className="h-1.5 w-5 rounded-sm" style={{ background: swAccent }} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-display text-base font-extrabold leading-tight">
                          {p.name}
                        </p>
                        {p.secret && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-ink/40 bg-sun/80 px-1.5 py-0.5 text-[9px] font-black text-on-sun">
                            <Sparkles className="h-2.5 w-2.5" /> Secret
                          </span>
                        )}
                        {p.eventId && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-ink/30 bg-paper px-1.5 py-0.5 text-[9px] font-bold text-ink-soft">
                            <Calendar className="h-2.5 w-2.5" /> Event
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-ink-soft">
                        {giftedNow
                          ? 'Wrapped & sent to chat!'
                          : p.complete
                            ? 'Already owns full pack'
                            : !p.giftable
                              ? 'No coin pieces left'
                              : `${p.ownedCount}/${p.totalCount} owned · ${p.tagline}`}
                      </p>
                    </div>

                    {giftedNow || p.complete ? (
                      <span
                        className={cn(
                          'inline-flex h-8 shrink-0 items-center gap-1 rounded-full border-2 border-ink px-2.5 text-xs font-bold',
                          giftedNow ? 'bg-kelly text-on-kelly' : 'bg-paper text-ink-soft'
                        )}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {giftedNow ? 'Sent' : 'Owned'}
                      </span>
                    ) : !p.giftable ? (
                      <span className="inline-flex h-8 shrink-0 items-center rounded-full border border-ink/25 bg-paper px-2.5 text-[11px] font-bold text-ink-soft">
                        Locked
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(giftingId) || !canAfford}
                        onClick={() => void handleGift(target.friend.userId, p.id, p.id)}
                        className={cn(
                          'btn-press h-9 shrink-0 px-3 text-xs [--press:2px] disabled:opacity-50',
                          isDev ? 'bg-kelly text-on-kelly' : 'bg-pink text-on-pink'
                        )}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Gift className="h-3.5 w-3.5" />
                        )}
                        {isBusy ? (
                          'Wrapping…'
                        ) : isDev ? (
                          'Free'
                        ) : !canAfford ? (
                          `Need ${p.giftPrice}¢`
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <span>{p.giftPrice}¢</span>
                            {p.rawPrice > p.giftPrice && (
                              <span className="text-[10px] line-through opacity-75">
                                {p.rawPrice}¢
                              </span>
                            )}
                          </span>
                        )}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </PrintScroll>
      </DialogContent>
    </Dialog>
  );
}
