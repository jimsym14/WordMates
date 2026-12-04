'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

import { useFirebase } from '@/components/firebase-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useSound } from '@/components/sound-provider';
import { socialGet, socialPost } from '@/lib/social-client';
import {
  CATALOG_BY_ID,
  DEFAULT_EQUIPPED,
  isLocalSlot,
  LOCAL_SLOTS,
  ownedKeysForSlot,
  type ClaimResult,
  type LocalSlot,
  type RewardsState,
  type Slot,
} from '@/lib/rewards/catalog';
import { evaluatePack, PACK_BY_ID } from '@/lib/rewards/packs';
import { normalizeCustomColorsMap, normalizePatternColors, type PatternColors } from '@/lib/rewards/palettes';
import { isGuestProfile } from '@/types/user';
import { forgetLooks } from '@/components/cosmetics/use-looks';

/**
 * Client side of rewards: holds the server's balance, applies equipped cosmetics
 * to <html> (theme-*, tiles-*, keys-*, paper-*), shuffles client-only slots
 * between matches when enabled, and turns claims into on-screen moments.
 * Equipped cosmetics, custom pattern colours and random style picks are cached
 * locally so the right look paints before sign-in resolves and stays intact in lobbies.
 */

const CACHE_KEY = 'wm-equipped';
const COLORS_CACHE_KEY = 'wm-custom-colors';
const RANDOM_CACHE_KEY = 'wm-random-styles-v1';
const EMPTY_COLORS: Record<string, PatternColors> = {};
// Slots that change the whole page are classes on <html>; the rest (frame, ink,
// title, banner) are drawn per player wherever that player appears.
const SLOT_PREFIX: Record<LocalSlot, string> = { theme: 'theme-', tiles: 'tiles-', keys: 'keys-', paper: 'paper-' };

export interface RandomStylesState {
  /** Which private (client-only) slots shuffle between matches. */
  enabled: Record<LocalSlot, boolean>;
  /** Last rolled key per local slot (persisted so lobbies keep the last random look). */
  current: Partial<Record<LocalSlot, string>>;
  /** Last match identifier rolled for, preventing mid-match re-rolls on refresh. */
  lastMatchKey: string | null;
}

const DEFAULT_RANDOM_STYLES: RandomStylesState = {
  enabled: { theme: false, tiles: false, keys: false, paper: false },
  current: {},
  lastMatchKey: null,
};

function normalizeRandomStyles(raw: unknown): RandomStylesState {
  if (!raw || typeof raw !== 'object') return DEFAULT_RANDOM_STYLES;
  const obj = raw as Partial<RandomStylesState>;
  const enabled: Record<LocalSlot, boolean> = {
    theme: Boolean(obj.enabled?.theme),
    tiles: Boolean(obj.enabled?.tiles),
    keys: Boolean(obj.enabled?.keys),
    paper: Boolean(obj.enabled?.paper),
  };
  const current: Partial<Record<LocalSlot, string>> = {};
  if (obj.current && typeof obj.current === 'object') {
    for (const slot of LOCAL_SLOTS) {
      const val = obj.current[slot];
      if (typeof val === 'string' && CATALOG_BY_ID.has(`${slot}:${val}`)) {
        current[slot] = val;
      }
    }
  }
  const lastMatchKey = typeof obj.lastMatchKey === 'string' ? obj.lastMatchKey : null;
  return { enabled, current, lastMatchKey };
}

function saveRandomStyles(next: RandomStylesState) {
  try {
    localStorage.setItem(RANDOM_CACHE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

function pickDifferentRandom(pool: string[], avoid?: string | null): string | null {
  if (pool.length === 0) return null;
  if (pool.length === 1) return pool[0];
  const candidates = avoid ? pool.filter((k) => k !== avoid) : pool;
  const source = candidates.length > 0 ? candidates : pool;
  return source[Math.floor(Math.random() * source.length)] ?? pool[0];
}

function resolveEffectiveEquipped(
  base: Record<Slot, string> | null,
  random: RandomStylesState,
  owned?: readonly string[] | null
): Record<Slot, string> | null {
  if (!base) return null;
  const out: Record<Slot, string> = { ...base };
  for (const slot of LOCAL_SLOTS) {
    if (!random.enabled[slot]) continue;
    const picked = random.current[slot];
    if (!picked) continue;
    if (owned && !ownedKeysForSlot(slot, owned).includes(picked)) continue;
    out[slot] = picked;
  }
  return out;
}

function applyEquipped(equipped: Record<Slot, string>) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  LOCAL_SLOTS.forEach((slot) => {
    const prefix = SLOT_PREFIX[slot];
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
  /** What you wear right now (including active random rolls for private slots). */
  equipped: Record<Slot, string> | null;
  /** Per-slot random settings and last rolled picks for client-only slots (theme, tiles, keys, paper). */
  randomStyles: RandomStylesState;
  /** Toggle random-between-matches for one private slot (rolls immediately when turned on). */
  setSlotRandom: (slot: LocalSlot, enabled: boolean) => void;
  /** Toggle random-between-matches for all private slots at once. */
  setAllLocalRandom: (enabled: boolean) => void;
  /** Roll fresh random picks immediately for enabled private slots (or a specific list). */
  rollRandomNow: (slots?: LocalSlot[]) => void;
  /** Roll fresh random picks when starting a distinct match (no-op if already rolled for this matchKey). */
  rollRandomForMatch: (matchKey: string) => void;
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
  const pathname = usePathname();
  const { user, profile } = useFirebase();
  const fx = useFx();
  const { playCue } = useSound();
  const [state, setState] = useState<RewardsState | null>(null);
  const [loading, setLoading] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const guest = profile ? isGuestProfile(profile) : true;
  const available = Boolean(user && !guest);

  // Paint the cached look (and last random pick) immediately before the server answers.
  const [cachedEquipped, setCachedEquipped] = useState<Record<Slot, string> | null>(null);
  const [cachedColors, setCachedColors] = useState<Record<string, PatternColors>>({});
  const [randomStyles, setRandomStyles] = useState<RandomStylesState>(DEFAULT_RANDOM_STYLES);
  const [randomLoaded, setRandomLoaded] = useState(false);
  const randomRef = useRef(randomStyles);
  randomRef.current = randomStyles;
  const previewActiveRef = useRef(false);

  useEffect(() => {
    let loadedRandom = DEFAULT_RANDOM_STYLES;
    try {
      const rawRandom = JSON.parse(localStorage.getItem(RANDOM_CACHE_KEY) ?? 'null');
      loadedRandom = normalizeRandomStyles(rawRandom);
      randomRef.current = loadedRandom;
      setRandomStyles(loadedRandom);
    } catch {
      /* ignore */
    }
    setRandomLoaded(true);

    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
      if (cached) {
        const full = { ...DEFAULT_EQUIPPED, ...cached };
        const eff = resolveEffectiveEquipped(full, loadedRandom, null) ?? full;
        applyEquipped(eff);
        setCachedEquipped(full);
      } else {
        const eff = resolveEffectiveEquipped(DEFAULT_EQUIPPED, loadedRandom, null) ?? DEFAULT_EQUIPPED;
        applyEquipped(eff);
      }
      const colors = JSON.parse(localStorage.getItem(COLORS_CACHE_KEY) ?? 'null');
      if (colors) setCachedColors(normalizeCustomColorsMap(colors));
    } catch {
      /* ignore */
    }
  }, []);

  const updateRandomStyles = useCallback((updater: (prev: RandomStylesState) => RandomStylesState) => {
    setRandomStyles((prev) => {
      const next = updater(prev);
      randomRef.current = next;
      saveRandomStyles(next);
      return next;
    });
  }, []);

  const commit = useCallback((next: RewardsState) => {
    const cleanColors = normalizeCustomColorsMap(next.customColors);
    const normalized: RewardsState = { ...next, customColors: cleanColors };
    stateRef.current = normalized;
    setState(normalized);
    if (!previewActiveRef.current) {
      const eff = resolveEffectiveEquipped(normalized.equipped, randomRef.current, normalized.owned) ?? normalized.equipped;
      applyEquipped(eff);
    }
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

  const baseEquipped = state?.equipped ?? (available || !profile ? cachedEquipped : null);
  const equipped = useMemo(
    () => resolveEffectiveEquipped(baseEquipped, randomStyles, state?.owned),
    [baseEquipped, randomStyles, state?.owned]
  );
  const effectiveEquippedRef = useRef<Record<Slot, string>>(equipped ?? DEFAULT_EQUIPPED);
  effectiveEquippedRef.current = equipped ?? DEFAULT_EQUIPPED;

  // Keep <html> classes synchronized whenever random state or equipped state updates.
  useEffect(() => {
    if (previewActiveRef.current) return;
    if (equipped) applyEquipped(equipped);
  }, [equipped]);

  const setSlotRandom = useCallback(
    (slot: LocalSlot, enabled: boolean) => {
      updateRandomStyles((prev) => {
        const nextEnabled = { ...prev.enabled, [slot]: enabled };
        const nextCurrent = { ...prev.current };
        if (enabled) {
          const pool = ownedKeysForSlot(slot, stateRef.current?.owned);
          const avoid = prev.current[slot] ?? stateRef.current?.equipped[slot] ?? DEFAULT_EQUIPPED[slot];
          const picked = pickDifferentRandom(pool, avoid);
          if (picked) nextCurrent[slot] = picked;
        } else {
          delete nextCurrent[slot];
        }
        return { ...prev, enabled: nextEnabled, current: nextCurrent };
      });
    },
    [updateRandomStyles]
  );

  const setAllLocalRandom = useCallback(
    (enabled: boolean) => {
      updateRandomStyles((prev) => {
        const nextEnabled: Record<LocalSlot, boolean> = {
          theme: enabled,
          tiles: enabled,
          keys: enabled,
          paper: enabled,
        };
        const nextCurrent: Partial<Record<LocalSlot, string>> = {};
        if (enabled) {
          for (const slot of LOCAL_SLOTS) {
            const pool = ownedKeysForSlot(slot, stateRef.current?.owned);
            const avoid = prev.current[slot] ?? stateRef.current?.equipped[slot] ?? DEFAULT_EQUIPPED[slot];
            const picked = pickDifferentRandom(pool, avoid);
            if (picked) nextCurrent[slot] = picked;
          }
        }
        return { ...prev, enabled: nextEnabled, current: nextCurrent };
      });
    },
    [updateRandomStyles]
  );

  const rollRandomNow = useCallback(
    (slots?: LocalSlot[]) => {
      updateRandomStyles((prev) => {
        const targets = slots ?? LOCAL_SLOTS.filter((s) => prev.enabled[s]);
        if (targets.length === 0) return prev;
        const nextCurrent = { ...prev.current };
        for (const slot of targets) {
          const pool = ownedKeysForSlot(slot, stateRef.current?.owned);
          const avoid = prev.current[slot] ?? stateRef.current?.equipped[slot] ?? DEFAULT_EQUIPPED[slot];
          const picked = pickDifferentRandom(pool, avoid);
          if (picked) nextCurrent[slot] = picked;
        }
        return { ...prev, current: nextCurrent };
      });
    },
    [updateRandomStyles]
  );

  const pendingMatchKeyRef = useRef<string | null>(null);

  const rollRandomForMatch = useCallback(
    (matchKey: string) => {
      const prev = randomRef.current;
      const activeSlots = LOCAL_SLOTS.filter((s) => prev.enabled[s]);
      if (activeSlots.length === 0) return;
      if (prev.lastMatchKey === matchKey) return;
      // If signed in and owned catalog hasn't arrived yet, defer until state loads.
      if (available && !stateRef.current) {
        pendingMatchKeyRef.current = matchKey;
        return;
      }
      pendingMatchKeyRef.current = null;
      updateRandomStyles((cur) => {
        const curActive = LOCAL_SLOTS.filter((s) => cur.enabled[s]);
        if (curActive.length === 0 || cur.lastMatchKey === matchKey) return cur;
        const nextCurrent = { ...cur.current };
        for (const slot of curActive) {
          const pool = ownedKeysForSlot(slot, stateRef.current?.owned);
          const avoid = cur.current[slot] ?? stateRef.current?.equipped[slot] ?? DEFAULT_EQUIPPED[slot];
          const picked = pickDifferentRandom(pool, avoid);
          if (picked) nextCurrent[slot] = picked;
        }
        return { ...cur, current: nextCurrent, lastMatchKey: matchKey };
      });
    },
    [available, updateRandomStyles]
  );

  // Flush any deferred match roll (e.g. cold boot into /speed?go=1) once owned styles load.
  useEffect(() => {
    if (!randomLoaded || !state || !pendingMatchKeyRef.current) return;
    const key = pendingMatchKeyRef.current;
    pendingMatchKeyRef.current = null;
    rollRandomForMatch(key);
  }, [randomLoaded, state, rollRandomForMatch]);

  // Detect entering any match route (/game/[id], /play/[id], /daily).
  // Lobbies (/lobby/[id], /lobbies, /) never roll, so they keep the last random look.
  const prevPathRef = useRef<string | null>(null);
  const dailyMatchKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!randomLoaded || !pathname) return;
    // Wait for owned items before rolling for signed-in users so the full locker is eligible.
    if (available && !state) return;

    const prevPath = prevPathRef.current;
    prevPathRef.current = pathname;

    let matchKey: string | null = null;
    const gameMatch = pathname.match(/^\/game\/([^/]+)/);
    const playMatch = pathname.match(/^\/play\/([^/]+)/);
    if (gameMatch) {
      matchKey = `game:${gameMatch[1]}`;
    } else if (playMatch) {
      matchKey = `play:${playMatch[1]}`;
    } else if (pathname === '/daily') {
      if (prevPath !== '/daily') {
        if (prevPath === null && randomRef.current.lastMatchKey?.startsWith('daily:')) {
          // Cold reload directly on /daily: keep the current daily roll.
          dailyMatchKeyRef.current = randomRef.current.lastMatchKey;
        } else {
          dailyMatchKeyRef.current = `daily:${Date.now()}`;
        }
      }
      matchKey = dailyMatchKeyRef.current;
    }

    if (matchKey) {
      rollRandomForMatch(matchKey);
    }
  }, [pathname, randomLoaded, available, state, rollRandomForMatch]);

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
      // Explicitly choosing a specific private style disables random for that slot so the pick sticks.
      if (item && isLocalSlot(item.slot) && randomRef.current.enabled[item.slot]) {
        const slot = item.slot;
        updateRandomStyles((prev) => {
          const nextCurrent = { ...prev.current };
          delete nextCurrent[slot];
          return { ...prev, enabled: { ...prev.enabled, [slot]: false }, current: nextCurrent };
        });
      }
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
    [commit, updateRandomStyles, user]
  );

  const equipPack = useCallback(
    async (packId: string) => {
      const pack = PACK_BY_ID.get(packId);
      const prev = stateRef.current;
      if (pack && prev) {
        const status = evaluatePack(pack, prev.owned);
        const packLocalSlots = status.ownedItems.map((i) => i.slot).filter(isLocalSlot);
        if (packLocalSlots.some((s) => randomRef.current.enabled[s])) {
          updateRandomStyles((cur) => {
            const nextEnabled = { ...cur.enabled };
            const nextCurrent = { ...cur.current };
            for (const s of packLocalSlots) {
              nextEnabled[s] = false;
              delete nextCurrent[s];
            }
            return { ...cur, enabled: nextEnabled, current: nextCurrent };
          });
        }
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
    [commit, updateRandomStyles, user]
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
    const base = effectiveEquippedRef.current ?? DEFAULT_EQUIPPED;
    if (!itemIds || (Array.isArray(itemIds) && itemIds.length === 0)) {
      previewActiveRef.current = false;
      applyEquipped(base);
      return;
    }
    previewActiveRef.current = true;
    const list = Array.isArray(itemIds) ? itemIds : [itemIds];
    const next = { ...base };
    for (const id of list) {
      const item = CATALOG_BY_ID.get(id);
      if (item) next[item.slot] = item.key;
    }
    applyEquipped(next);
  }, []);

  const customColors = state?.customColors ?? (available || !profile ? cachedColors : EMPTY_COLORS);
  const frameColors = equipped ? (customColors[`frame:${equipped.frame}`] ?? null) : null;
  const bannerColors = equipped ? (customColors[`banner:${equipped.banner}`] ?? null) : null;

  const value = useMemo(
    () => ({
      state,
      equipped,
      randomStyles,
      setSlotRandom,
      setAllLocalRandom,
      rollRandomNow,
      rollRandomForMatch,
      customColors,
      frameColors,
      bannerColors,
      loading,
      available,
      refresh,
      claim,
      buy,
      buyPack,
      equip,
      equipPack,
      customize,
      redeem,
      preview,
    }),
    [
      state,
      equipped,
      randomStyles,
      setSlotRandom,
      setAllLocalRandom,
      rollRandomNow,
      rollRandomForMatch,
      customColors,
      frameColors,
      bannerColors,
      loading,
      available,
      refresh,
      claim,
      buy,
      buyPack,
      equip,
      equipPack,
      customize,
      redeem,
      preview,
    ]
  );

  return <RewardsContext.Provider value={value}>{children}</RewardsContext.Provider>;
}

export function useRewards() {
  const ctx = useContext(RewardsContext);
  if (!ctx) throw new Error('useRewards must be used within RewardsProvider');
  return ctx;
}
