'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, Coins, Gift, Heart, Loader2, Search, Sparkles } from 'lucide-react';

import { Banner } from '@/components/cosmetics/looks';
import { PrintScroll } from '@/components/print-scroll';
import { ProfileFrame } from '@/components/profile-frame';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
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

/** Mini Market-style visual preview of a Style Pack (Banner + Frame + Theme + Board + Keys). */
function MiniPackVisual({ packId, compact = false }: { packId: string; compact?: boolean }) {
  const pack = PACK_BY_ID.get(packId);
  const items = (pack?.items ?? [])
    .map((id) => CATALOG_BY_ID.get(id))
    .filter((i): i is NonNullable<typeof i> => Boolean(i));

  const themeItem = items.find((i) => i.slot === 'theme');
  const bannerItem = items.find((i) => i.slot === 'banner');
  const frameItem = items.find((i) => i.slot === 'frame');
  const paperItem = items.find((i) => i.slot === 'paper');
  const keysItem = items.find((i) => i.slot === 'keys');

  const swPaper = themeItem?.swatch[0] ?? '#F2EFE6';
  const swInk = themeItem?.swatch[1] ?? '#1B2140';
  const swAccent = themeItem?.swatch[2] ?? '#FF3E8A';
  const swDark = themeItem?.swatch[3];

  const hasCustomKeyPreview =
    keysItem && !['classic', 'typewriter', 'linotype', 'neon', 'teamo'].includes(keysItem.key);

  return (
    <div className="overflow-hidden rounded-md border-2 border-ink bg-paper-sunk">
      <div className={cn('relative w-full', compact ? 'h-14' : 'h-[4.5rem]')}>
        {bannerItem ? (
          <Banner
            banner={bannerItem.key}
            colors={null}
            className="flex h-full w-full items-center justify-between gap-2 px-2.5"
          >
            <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
              <ProfileFrame name="WM" frame={frameItem?.key ?? 'none'} size={compact ? 36 : 44} />
            </span>
            {themeItem && (
              <span
                className={cn(
                  'relative flex shrink-0 overflow-hidden rounded border-2 border-ink shadow-print-sm',
                  compact ? 'h-8 w-12' : 'h-10 w-14'
                )}
                aria-hidden
              >
                <span
                  className="flex flex-1 flex-col justify-between p-0.5"
                  style={{ background: swPaper, color: swInk }}
                >
                  <span className="font-display text-[10px] font-black leading-none">Aa</span>
                  <span className="h-1 w-3.5 rounded-sm" style={{ background: swAccent }} />
                </span>
                {swDark && (
                  <span
                    className="flex w-[38%] flex-col justify-between p-0.5"
                    style={{ background: swDark, color: swPaper }}
                  >
                    <span className="font-display text-[8px] font-black leading-none">Aa</span>
                    <span className="h-1 w-2 rounded-sm" style={{ background: swAccent }} />
                  </span>
                )}
              </span>
            )}
          </Banner>
        ) : (
          <div
            className="flex h-full w-full items-center justify-between gap-2 px-2.5"
            style={{ background: swPaper, color: swInk }}
          >
            <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
              <ProfileFrame name="WM" frame={frameItem?.key ?? 'none'} size={compact ? 36 : 44} />
            </span>
            <span className="h-2.5 w-10 rounded-sm border border-ink" style={{ background: swAccent }} />
          </div>
        )}
      </div>

      {/* Mini board paper + keyboard strip */}
      <div
        className={cn(
          'flex h-7 items-center justify-between gap-1.5 border-t-2 border-ink bg-paper-raised px-2',
          paperItem && paperItem.key !== 'plain' && `paper-swatch-${paperItem.key}`
        )}
        aria-hidden
      >
        <span className="flex items-center gap-0.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-[2px] border border-ink bg-kelly font-display text-[8px] font-black text-on-kelly">
            W
          </span>
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-[2px] border border-ink bg-sun font-display text-[8px] font-black text-on-sun">
            M
          </span>
        </span>
        {keysItem && (
          <span className={cn('flex items-center gap-0.5', hasCustomKeyPreview && `keys-preview-${keysItem.key}`)}>
            {['Q', 'W', 'E'].map((ch, idx) =>
              hasCustomKeyPreview ? (
                <span
                  key={ch}
                  className={cn(
                    'key-sample grid h-4 w-4 place-items-center text-[8px] font-extrabold',
                    idx === 2 && 'key-sample-wide'
                  )}
                >
                  {ch}
                </span>
              ) : (
                <span
                  key={ch}
                  className="grid h-4 w-4 place-items-center rounded-[2px] border text-[8px] font-bold"
                  style={{
                    background: keysItem.swatch[0] ?? '#FBF9F3',
                    color: keysItem.swatch[1] ?? '#1B2140',
                    borderColor: keysItem.swatch[1] ?? '#1B2140',
                  }}
                >
                  {ch}
                </span>
              )
            )}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Tactile Boutique Gift Counter modal:
 *  - Stable primitive targetKey prevents any reloading loop on parent re-renders.
 *  - Developers can gift ANY pack for free (0 coins).
 *  - Regular players can gift coin-buyable packs using real coins.
 *  - Shows actual Market-style pack visuals + a cute gift tag note composer.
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

  // Stable primitive key so inline `target` objects in parent renders never trigger reload loops.
  const targetKey = !target
    ? null
    : target.mode === 'pack'
      ? `pack:${target.pack.id}`
      : `friend:${target.friend.userId}`;
  const targetRef = useRef(target);
  targetRef.current = target;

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

  const fetchOptions = useCallback(async (key: string) => {
    setLoading(true);
    setError(null);
    try {
      if (key.startsWith('pack:')) {
        const packId = key.slice(5);
        const res = await socialGet<{ friends: FriendGiftRow[]; isDev: boolean; senderCoins: number }>(
          `/api/rewards/gift-pack?pack=${encodeURIComponent(packId)}`
        );
        setFriends(res.friends ?? []);
        setPacks(null);
        setIsDev(Boolean(res.isDev));
        setSenderCoins(res.senderCoins ?? 0);
      } else if (key.startsWith('friend:')) {
        const friendId = key.slice(7);
        const res = await socialGet<{ packs: PackGiftRow[]; isDev: boolean; senderCoins: number }>(
          `/api/rewards/gift-pack?friend=${encodeURIComponent(friendId)}`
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
  }, []);

  useEffect(() => {
    if (!open || !targetKey) return;
    setQuery('');
    setNote(CUTE_NOTES[0]);
    setJustGifted(new Set());
    void fetchOptions(targetKey);
  }, [open, targetKey, fetchOptions]);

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
      if (targetRef.current?.mode === 'pack') {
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

  const isPackBrowse = target.mode === 'friend';
  const showSearch = isPackBrowse || (friends !== null && friends.length > 5);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'flex h-[min(92dvh,48rem)] w-[calc(100vw-1rem)] flex-col gap-0 overflow-hidden p-0',
          isPackBrowse ? 'max-w-xl' : 'max-w-md'
        )}
      >
        <DialogDescription className="sr-only">
          Send a wrapped style pack gift to a friend in chat
        </DialogDescription>

        {/* Ribbon-trimmed gift counter header */}
        <header className="relative shrink-0 border-b-2 border-ink bg-paper-raised px-4 pb-3.5 pt-4 sm:px-5">
          {/* Playful top candy-stripe gift ribbon edge */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
            style={{
              backgroundImage:
                'repeating-linear-gradient(135deg, hsl(var(--pink)) 0 12px, hsl(var(--sun)) 12px 24px)',
            }}
          />

          <div className="mt-0.5 flex items-center justify-between gap-2 pr-8">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider shadow-print-sm',
                isDev ? 'bg-kelly text-on-kelly' : 'bg-pink text-on-pink'
              )}
            >
              <Gift className="h-3 w-3" />
              {isDev ? 'Dev Gift · All Free' : 'Gift Counter'}
            </span>
            {!isDev && (
              <span className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-xs font-black text-on-sun shadow-print-sm">
                <Coins className="h-3.5 w-3.5" />
                <span className="numeral">{senderCoins}</span>
              </span>
            )}
          </div>

          {target.mode === 'pack' ? (
            <div className="mt-2.5 grid gap-2.5">
              <div>
                <DialogTitle className="font-display text-2xl font-extrabold leading-tight">
                  Gift {target.pack.name}
                </DialogTitle>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Wrapped &amp; sent to your friend’s chat — they unwrap it once to claim.
                </p>
              </div>
              <MiniPackVisual packId={target.pack.id} compact />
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
                  Wrap a gift for {friendLabel(target.friend)}
                </DialogTitle>
                <p className="text-xs text-ink-soft">
                  {isDev
                    ? 'Every pack in the catalog is free to gift from a dev account.'
                    : 'Pick a coin pack — it lands wrapped in your chat with your note.'}
                </p>
              </div>
            </div>
          )}

          {/* Cute letterpress Gift Tag note composer */}
          <div className="mt-3 rounded-lg border-2 border-dashed border-ink/40 bg-paper p-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="wm-gift-note-input"
                className="flex items-center gap-1.5 text-[11px] font-extrabold text-ink"
              >
                <Heart className="h-3 w-3 fill-pink text-pink" />
                Gift tag note
              </label>
              <span className="numeral text-[10px] font-semibold text-ink-soft">
                {note.length}/160
              </span>
            </div>
            <input
              id="wm-gift-note-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={160}
              placeholder="Write a cute note to unwrap with…"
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
                placeholder={target.mode === 'pack' ? 'Filter friends…' : 'Search style packs…'}
                name="wm-gift-search"
                {...NO_AUTOFILL}
                className="h-9 w-full rounded-md border-2 border-ink bg-card pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              />
            </label>
          )}
        </header>

        {/* Scrollable body */}
        <PrintScroll contentClassName="px-3.5 py-3.5 sm:px-4">
          {loading ? (
            isPackBrowse ? (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-busy>
                {Array.from({ length: 4 }, (_, i) => (
                  <li key={i} className="rounded-lg border-2 border-ink/15 bg-card p-2.5">
                    <div className="h-24 animate-pulse rounded bg-ink/10" />
                    <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-ink/10" />
                    <div className="mt-2 h-9 animate-pulse rounded bg-ink/10" />
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="space-y-2" aria-busy>
                {Array.from({ length: 4 }, (_, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 rounded-lg border-2 border-ink/15 bg-card p-2.5"
                  >
                    <span className="h-10 w-10 animate-pulse rounded-full bg-ink/10" />
                    <span className="h-4 flex-1 animate-pulse rounded bg-ink/10" />
                    <span className="h-8 w-20 animate-pulse rounded bg-ink/10" />
                  </li>
                ))}
              </ul>
            )
          ) : error ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-tomato">{error}</p>
              <button
                type="button"
                onClick={() => targetKey && void fetchOptions(targetKey)}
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
                            ? 'Wrapped & sent to chat!'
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
                            'Send · Free'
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
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredPacks.map((p) => {
                const isBusy = giftingId === p.id;
                const giftedNow = justGifted.has(p.id);
                const canAfford = isDev || senderCoins >= p.giftPrice;
                const saved = p.rawPrice > p.giftPrice ? p.rawPrice - p.giftPrice : 0;
                return (
                  <li
                    key={p.id}
                    className={cn(
                      'relative flex flex-col rounded-lg border-2 border-ink bg-card p-2.5 shadow-print-sm transition-transform',
                      giftedNow && 'shadow-[3px_3px_0_hsl(var(--kelly))]'
                    )}
                  >
                    {/* Corner tag */}
                    {p.secret && (
                      <span className="absolute -right-1.5 -top-1.5 z-10 inline-flex items-center gap-0.5 rounded-full border-2 border-ink bg-sun px-2 py-0.5 text-[10px] font-black text-on-sun shadow-print-sm">
                        <Sparkles className="h-2.5 w-2.5" /> Secret
                      </span>
                    )}
                    {!p.secret && p.eventId && (
                      <span className="absolute -right-1.5 -top-1.5 z-10 inline-flex items-center gap-0.5 rounded-full border-2 border-ink bg-paper px-2 py-0.5 text-[10px] font-black text-ink shadow-print-sm">
                        <Calendar className="h-2.5 w-2.5 text-pink" /> Event
                      </span>
                    )}
                    {!p.secret && !p.eventId && !isDev && saved > 0 && p.giftable && !p.complete && (
                      <span className="absolute -right-1.5 -top-1.5 z-10 inline-flex items-center rounded-full border-2 border-ink bg-sun px-2 py-0.5 text-[10px] font-black text-on-sun shadow-print-sm">
                        Save {saved}¢
                      </span>
                    )}

                    {/* Real Market-style Pack Visual */}
                    <MiniPackVisual packId={p.id} />

                    <div className="mt-2 flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <p className="truncate font-display text-base font-extrabold leading-tight">
                          {p.name}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-soft">
                          {p.tagline}
                        </p>
                      </div>
                      <span className="numeral shrink-0 rounded-full border border-ink/25 bg-paper px-1.5 py-0.5 text-[10px] font-bold text-ink-soft">
                        {p.ownedCount}/{p.totalCount}
                      </span>
                    </div>

                    <div className="mt-auto pt-2.5">
                      {giftedNow || p.complete ? (
                        <span
                          className={cn(
                            'inline-flex h-9 w-full items-center justify-center gap-1 rounded-md border-2 border-ink text-xs font-bold',
                            giftedNow ? 'bg-kelly text-on-kelly' : 'bg-paper text-ink-soft'
                          )}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {giftedNow ? 'Wrapped & sent!' : 'Already owned'}
                        </span>
                      ) : !p.giftable ? (
                        <span className="inline-flex h-9 w-full items-center justify-center rounded-md border border-ink/25 bg-paper text-xs font-semibold text-ink-soft">
                          No coin pieces left
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(giftingId) || !canAfford}
                          onClick={() => void handleGift(target.friend.userId, p.id, p.id)}
                          className={cn(
                            'btn-press h-9 w-full text-xs [--press:2px] disabled:opacity-50',
                            isDev ? 'bg-kelly text-on-kelly' : 'bg-pink text-on-pink'
                          )}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Gift className="h-3.5 w-3.5 shrink-0" />
                          )}
                          {isBusy ? (
                            'Wrapping…'
                          ) : isDev ? (
                            'Wrap & Send · Free'
                          ) : !canAfford ? (
                            `Need ${p.giftPrice}¢`
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <span>Gift · {p.giftPrice}¢</span>
                              {p.rawPrice > p.giftPrice && (
                                <span className="text-[10px] line-through opacity-75">
                                  {p.rawPrice}¢
                                </span>
                              )}
                            </span>
                          )}
                        </button>
                      )}
                    </div>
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
