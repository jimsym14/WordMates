'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useFirebase } from '@/components/firebase-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useSound } from '@/components/sound-provider';
import { socialGet, socialPost } from '@/lib/social-client';
import { CATALOG_BY_ID, DEFAULT_EQUIPPED, type ClaimResult, type RewardsState, type Slot } from '@/lib/rewards/catalog';
import { isGuestProfile } from '@/types/user';
import { forgetLooks } from '@/components/cosmetics/use-looks';

/**
 * Client side of rewards: holds the server's balance, applies equipped cosmetics
 * to <html> (theme-*, tiles-*, keys-*), and turns claims into on-screen moments.
 * Equipped cosmetics are cached locally so the right theme paints before sign-in resolves.
 */

const CACHE_KEY = 'wm-equipped';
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
  loading: boolean;
  available: boolean;
  refresh: () => Promise<void>;
  /** Claims and plays the reward moment. Quietly does nothing for guests or repeats. */
  claim: (input: ClaimInput, opts?: { silent?: boolean }) => Promise<ClaimResult | null>;
  buy: (itemId: string) => Promise<void>;
  equip: (itemId: string) => Promise<void>;
  redeem: (code: string) => Promise<string[]>;
  /** Try an item on without owning it (reverts on `preview(null)`). */
  preview: (itemId: string | null) => void;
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
  useEffect(() => {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
      if (cached) {
        const full = { ...DEFAULT_EQUIPPED, ...cached };
        applyEquipped(full);
        setCachedEquipped(full);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const commit = useCallback((next: RewardsState) => {
    setState(next);
    applyEquipped(next.equipped);
    localStorage.setItem(CACHE_KEY, JSON.stringify(next.equipped));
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

  const equip = useCallback(
    async (itemId: string) => {
      const item = CATALOG_BY_ID.get(itemId);
      const prev = stateRef.current;
      if (item && prev) commit({ ...prev, equipped: { ...prev.equipped, [item.slot]: item.key } });
      try {
        const { state: next } = await socialPost<{ state: RewardsState }>('/api/rewards/equip', { item: itemId });
        commit(next);
        if (user) forgetLooks(user.uid); // your name colour/title shows fresh everywhere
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

  const preview = useCallback((itemId: string | null) => {
    const base = stateRef.current?.equipped ?? DEFAULT_EQUIPPED;
    if (!itemId) {
      applyEquipped(base);
      return;
    }
    const item = CATALOG_BY_ID.get(itemId);
    if (item) applyEquipped({ ...base, [item.slot]: item.key });
  }, []);

  const equipped = state?.equipped ?? (available || !profile ? cachedEquipped : null);
  const value = useMemo(
    () => ({ state, equipped, loading, available, refresh, claim, buy, equip, redeem, preview }),
    [state, equipped, loading, available, refresh, claim, buy, equip, redeem, preview]
  );

  return <RewardsContext.Provider value={value}>{children}</RewardsContext.Provider>;
}

export function useRewards() {
  const ctx = useContext(RewardsContext);
  if (!ctx) throw new Error('useRewards must be used within RewardsProvider');
  return ctx;
}
