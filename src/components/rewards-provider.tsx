'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useFirebase } from '@/components/firebase-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useSound } from '@/components/sound-provider';
import { socialGet, socialPost } from '@/lib/social-client';
import { CATALOG_BY_ID, DEFAULT_EQUIPPED, type ClaimResult, type RewardsState, type Slot } from '@/lib/rewards/catalog';
import { evaluatePack, PACK_BY_ID } from '@/lib/rewards/packs';
import { normalizeCustomColorsMap, normalizePatternColors, type PatternColors } from '@/lib/rewards/palettes';
import { isGuestProfile } from '@/types/user';
import { forgetLooks } from '@/components/cosmetics/use-looks';

/**
 * Client side of rewards: holds the server's balance, applies equipped cosmetics
 * to <html> (theme-*, tiles-*, keys-*), and turns claims into on-screen moments.
 * Equipped cosmetics and custom pattern colours are cached locally so the right
 * look paints before sign-in resolves.
 */

const CACHE_KEY = 'wm-equipped';
const COLORS_CACHE_KEY = 'wm-custom-colors';
const EMPTY_COLORS: Record<string, PatternColors> = {};
// Slots that change the whole page are classes on <html>; the rest (frame, ink,
// title, banner) are drawn per player wherever that player appears.
const SLOT_PREFIX: Partial<Record<Slot, string>> = { theme: 'theme-', tiles: 'tiles-', keys: 'keys-', paper: 'paper-' };

function applyEquipped(equipped: Record<Slot, string>) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  (Object.keys(SLOT_PREFIX) as (keyof typeof SLOT_PREFIX)[]).forEach((slot) => {
    const prefix = SLOT_PREFIX[slot]!;
    Array.from(root.classList)
      .filter((c) => c.startsWith(prefix))
      .forEach((c) => root.classList.remove(c));
    const key = equipped[slot];
    if (key && key !== DEFAULT_EQUIPPED[slot]) root.classList.add(prefix + key);
  });
}

type ClaimInput = { source: 'game' | 'daily' | 'speed' | 'play'; id: string; solved?: number; best?: number; minutes?: number };

interface RewardsContextValue {
  state: RewardsState | null;
  /** What you wear: the server's answer, or the last one cached on this device while it loads. */
  equipped: Record<Slot, string> | null;
  /** Custom ink pairs keyed by item id (`banner:*`, `frame:*`). */
  customColors: Record<string, PatternColors>;
  /** Active custom inks for your equipped frame (or null for default theme inks). */
  frameColors: PatternColors | null;
  /** Active custom inks for your equipped banner (or null for default theme inks). */
  bannerColors: PatternColors | null;
  loading: boolean;
  available: boolean;
  refresh: () => Promise<void>;
  /** Claims and plays the reward moment. Quietly does nothing for guests or repeats. */
  claim: (input: ClaimInput, opts?: { silent?: boolean }) => Promise<ClaimResult | null>;
  buy: (itemId: string) => Promise<void>;
  buyPack: (packId: string) => Promise<void>;
  equip: (itemId: string) => Promise<void>;
  equipPack: (packId: string) => Promise<void>;
  /** Save (or reset with null) custom two-ink colours for an owned banner or frame. */
  customize: (itemId: string, colors: PatternColors | null) => Promise<void>;
  redeem: (code: string) => Promise<string[]>;
  /** Try one item or a whole pack of items on without owning them (reverts on `preview(null)`). */
  preview: (itemIds: string | string[] | null) => void;
}

const RewardsContext = createContext<RewardsContextValue | null>(null);

export function RewardsProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useFirebase();
  const fx = useFx();
  const { playCue } = useSound();
  const [state, setState] = useState<RewardsState | null>(null);
  const [loading, setLoading] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const guest = profile ? isGuestProfile(profile) : true;
  const available = Boolean(user && !guest);

  // Paint the cached look immediately, and keep it for headers until the server answers.
  const [cachedEquipped, setCachedEquipped] = useState<Record<Slot, string> | null>(null);
  const [cachedColors, setCachedColors] = useState<Record<string, PatternColors>>({});
  useEffect(() => {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
      if (cached) {
        const full = { ...DEFAULT_EQUIPPED, ...cached };
        applyEquipped(full);
        setCachedEquipped(full);
      }
      const colors = JSON.parse(localStorage.getItem(COLORS_CACHE_KEY) ?? 'null');
      if (colors) setCachedColors(normalizeCustomColorsMap(colors));
    } catch {
      /* ignore */
    }
  }, []);

  const commit = useCallback((next: RewardsState) => {
    const cleanColors = normalizeCustomColorsMap(next.customColors);
    const normalized: RewardsState = { ...next, customColors: cleanColors };
    setState(normalized);
    applyEquipped(normalized.equipped);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(normalized.equipped));
      localStorage.setItem(COLORS_CACHE_KEY, JSON.stringify(cleanColors));
    } catch {
      /* ignore */
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!available) return;
    setLoading(true);
    try {
      const { state: next } = await socialGet<{ state: RewardsState }>('/api/rewards');
      commit(next);
    } catch (e) {
      console.warn('Rewards unavailable', e);
    } finally {
      setLoading(false);
    }
  }, [available, commit]);

  useEffect(() => {
    if (available) void refresh();
    else setState(null);
  }, [available, refresh]);

  const claim = useCallback(
    async (input: ClaimInput, opts?: { silent?: boolean }) => {
      if (!available) return null;
      try {
        const res = await socialPost<ClaimResult>('/api/rewards/claim', input);
        commit(res.state);
        if (!res.alreadyClaimed && !opts?.silent && (res.xp || res.coins)) {
          await fx.fire({
            kind: 'reward',
            xp: res.xp,
            coins: res.coins,
            level: res.levelUp ?? undefined,
            unlocked: res.unlocked,
            achieved: res.achieved,
          });
        }
        return res;
      } catch (e) {
        console.warn('Reward claim failed', e);
        return null;
      }
    },
    [available, commit, fx]
  );

  const buy = useCallback(
    async (itemId: string) => {
      const { state: next } = await socialPost<{ state: RewardsState }>('/api/rewards/buy', { item: itemId });
      commit(next);
      playCue({ kind: 'unlock' });
    },
    [commit, playCue]
  );

  const buyPack = useCallback(
    async (packId: string) => {
      const { state: next } = await socialPost<{ state: RewardsState }>('/api/rewards/buy', { pack: packId });
      commit(next);
      playCue({ kind: 'unlock' });
    },
    [commit, playCue]
  );

  const equip = useCallback(
    async (itemId: string) => {
      const item = CATALOG_BY_ID.get(itemId);
      const prev = stateRef.current;
      if (item && prev) commit({ ...prev, equipped: { ...prev.equipped, [item.slot]: item.key } });
      try {
        const { state: next } = await socialPost<{ state: RewardsState }>('/api/rewards/equip', { item: itemId });
        commit(next);
        if (user) forgetLooks(user.uid); // your look shows fresh everywhere
      } catch (e) {
        if (prev) commit(prev);
        throw e;
      }
    },
    [commit, user]
  );

  const equipPack = useCallback(
    async (packId: string) => {
      const pack = PACK_BY_ID.get(packId);
      const prev = stateRef.current;
      if (pack && prev) {
        const status = evaluatePack(pack, prev.owned);
        const optimisticEquipped = { ...prev.equipped };
        for (const item of status.ownedItems) optimisticEquipped[item.slot] = item.key;
        commit({ ...prev, equipped: optimisticEquipped });
      }
      try {
        const { state: next } = await socialPost<{ state: RewardsState }>('/api/rewards/equip', { pack: packId });
        commit(next);
        if (user) forgetLooks(user.uid);
      } catch (e) {
        if (prev) commit(prev);
        throw e;
      }
    },
    [commit, user]
  );

  const customize = useCallback(
    async (itemId: string, colors: PatternColors | null) => {
      const prev = stateRef.current;
      const norm = colors ? normalizePatternColors(colors) : null;
      if (prev) {
        const nextColors = { ...prev.customColors };
        if (norm) nextColors[itemId] = norm;
        else delete nextColors[itemId];
        commit({ ...prev, customColors: nextColors });
      }
      try {
        const { state: next } = await socialPost<{ state: RewardsState }>('/api/rewards/customize', { item: itemId, colors: norm });
        commit(next);
        if (user) forgetLooks(user.uid);
      } catch (e) {
        if (prev) commit(prev);
        throw e;
      }
    },
    [commit, user]
  );

  const redeem = useCallback(
    async (code: string) => {
      const res = await socialPost<{ state: RewardsState; unlocked: string[] }>('/api/rewards/redeem', { code });
      commit(res.state);
      playCue({ kind: 'secret' });
      return res.unlocked;
    },
    [commit, playCue]
  );

  const preview = useCallback((itemIds: string | string[] | null) => {
    const base = stateRef.current?.equipped ?? DEFAULT_EQUIPPED;
    if (!itemIds || (Array.isArray(itemIds) && itemIds.length === 0)) {
      applyEquipped(base);
      return;
    }
    const list = Array.isArray(itemIds) ? itemIds : [itemIds];
    const next = { ...base };
    for (const id of list) {
      const item = CATALOG_BY_ID.get(id);
      if (item) next[item.slot] = item.key;
    }
    applyEquipped(next);
  }, []);

  const equipped = state?.equipped ?? (available || !profile ? cachedEquipped : null);
  const customColors = state?.customColors ?? (available || !profile ? cachedColors : EMPTY_COLORS);
  const frameColors = equipped ? (customColors[`frame:${equipped.frame}`] ?? null) : null;
  const bannerColors = equipped ? (customColors[`banner:${equipped.banner}`] ?? null) : null;

  const value = useMemo(
    () => ({ state, equipped, customColors, frameColors, bannerColors, loading, available, refresh, claim, buy, buyPack, equip, equipPack, customize, redeem, preview }),
    [state, equipped, customColors, frameColors, bannerColors, loading, available, refresh, claim, buy, buyPack, equip, equipPack, customize, redeem, preview]
  );

  return <RewardsContext.Provider value={value}>{children}</RewardsContext.Provider>;
}

export function useRewards() {
  const ctx = useContext(RewardsContext);
  if (!ctx) throw new Error('useRewards must be used within RewardsProvider');
  return ctx;
}
