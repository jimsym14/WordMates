"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { collection, limit, onSnapshot, query, where } from "firebase/firestore";

import { useFirebase } from "@/components/firebase-provider";
import { useToast } from "@/hooks/use-toast";
import { useNotificationPrefs } from "@/hooks/use-notification-prefs";
import {
  categoryForNotificationType,
  isInQuietHours,
  type NotificationPrefs,
} from "@/lib/notifications/prefs";
import { updatePreferences } from "@/lib/profiles";
import { NOTIFICATIONS_COLLECTION } from "@/lib/social/constants";
import { socialGet, socialPost, SocialClientError } from "@/lib/social-client";
import { isGuestProfile } from "@/types/user";
import type { NotificationItem } from "@/types/social";

const MAX_CACHED_NOTIFICATIONS = 50;
const ACTIVE_GAME_RE = /^\/(game|play|speed|daily)(\/|$)/;

type NotificationsContextValue = {
  notifications: NotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  prefs: NotificationPrefs;
  updatePrefs: (updater: NotificationPrefs | ((prev: NotificationPrefs) => NotificationPrefs)) => NotificationPrefs;
  refreshNotifications: () => Promise<void>;
  markNotificationsRead: (ids: string[]) => Promise<void>;
  markAllRead: () => Promise<void>;
};

const NotificationsContext = createContext<NotificationsContextValue | undefined>(undefined);

const normalizeNotification = (input: NotificationItem): NotificationItem => ({
  id: input.id,
  type: input.type,
  payload: input.payload ?? null,
  createdAt: input.createdAt ?? null,
  read: Boolean(input.read),
});

const createdMs = (n: NotificationItem) => {
  if (!n.createdAt) return 0;
  const t = Date.parse(n.createdAt);
  return Number.isFinite(t) ? t : 0;
};

const describeToast = (notification: NotificationItem) => {
  const payload = (notification.payload ?? {}) as Record<string, unknown>;
  const actor =
    typeof payload.fromDisplayName === "string" && payload.fromDisplayName.trim()
      ? payload.fromDisplayName
      : typeof payload.by === "string" && payload.by.trim()
        ? payload.by
        : typeof payload.from === "string" && payload.from.trim()
          ? payload.from
          : "A player";

  switch (notification.type) {
    case "friend-request":
      return { title: "New friend request", description: `${actor} wants to connect with you.` };
    case "friend-accept":
      return { title: "Friend request accepted", description: `${actor} is now on your friends list.` };
    case "turn-ready": {
      const summary = typeof payload.summary === "string" && payload.summary.trim() ? payload.summary : `${actor} made a move.`;
      return { title: "Your turn!", description: summary };
    }
    case "match-update": {
      const title = typeof payload.title === "string" && payload.title.trim() ? payload.title : "Match update";
      const summary = typeof payload.summary === "string" && payload.summary.trim() ? payload.summary : `${actor} updated the match.`;
      return { title, description: summary };
    }
    default:
      // `game-invite` and `pack-gift` have dedicated cards in LobbyInviteToast; `chat-entry` is too noisy.
      return null;
  }
};

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user, profile, db } = useFirebase();
  const pathname = usePathname() ?? "/";
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const canUseNotifications = Boolean(user) && profile ? !isGuestProfile(profile) : false;

  const persistRemotePrefs = useCallback(
    (next: NotificationPrefs) => {
      if (!db || !user || !canUseNotifications) return;
      void updatePreferences(db, user.uid, { notifications: next }).catch((err) =>
        console.warn("Failed to save notification prefs", err)
      );
    },
    [db, user, canUseNotifications]
  );

  const { prefs, updatePrefs } = useNotificationPrefs(
    canUseNotifications ? (profile?.preferences?.notifications ?? null) : null,
    persistRemotePrefs
  );

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const refreshNotifications = useCallback(async () => {
    if (!canUseNotifications) {
      setNotifications([]);
      return;
    }
    setIsLoading(true);
    try {
      const response = await socialGet<{ notifications: NotificationItem[] }>("/api/notifications?unread=false");
      const normalized = (response.notifications ?? [])
        .map(normalizeNotification)
        .filter((n) => n.type !== "chat-entry")
        .sort((a, b) => createdMs(b) - createdMs(a))
        .slice(0, MAX_CACHED_NOTIFICATIONS);
      setNotifications(normalized);
    } catch (error) {
      const message = error instanceof SocialClientError ? error.message : "Unable to load notifications";
      console.warn(message, error);
    } finally {
      setIsLoading(false);
    }
  }, [canUseNotifications]);

  // Real-time equality-only Firestore listener for unread notifications (no composite index needed).
  const seededIdsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!canUseNotifications || !db || !user) {
      setNotifications([]);
      seededIdsRef.current = null;
      return;
    }

    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      where("userId", "==", user.uid),
      where("read", "==", false),
      limit(30)
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const unread: NotificationItem[] = snapshot.docs
          .map((d) => {
            const data = d.data() as Record<string, unknown> & { createdAt?: { toDate?: () => Date } };
            return normalizeNotification({
              id: d.id,
              type: data.type as NotificationItem["type"],
              payload: (data.payload as Record<string, unknown>) ?? null,
              createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? null,
              read: false,
            });
          })
          .filter((n) => n.type !== "chat-entry")
          .sort((a, b) => createdMs(b) - createdMs(a));

        // Announce newly arriving non-invite/non-gift items once, honoring user prefs.
        if (seededIdsRef.current === null) {
          seededIdsRef.current = new Set(unread.map((u) => u.id));
        } else {
          const p = prefsRef.current;
          const inGame = ACTIVE_GAME_RE.test(pathnameRef.current);
          for (const n of unread) {
            if (seededIdsRef.current.has(n.id)) continue;
            seededIdsRef.current.add(n.id);
            const cat = categoryForNotificationType(n.type);
            if (!p.inAppEnabled) continue;
            if (cat && !p.categories[cat].inApp) continue;
            if (isInQuietHours(p)) continue;
            if (inGame && p.inGameMode === "off") continue;
            const summary = describeToast(n);
            if (summary) {
              toast({ title: summary.title, description: summary.description });
            }
          }
        }

        setNotifications((prev) => {
          const unreadMap = new Map(unread.map((u) => [u.id, u]));
          const readHistory = prev.filter((item) => item.read && !unreadMap.has(item.id));
          return [...unread, ...readHistory]
            .sort((a, b) => createdMs(b) - createdMs(a))
            .slice(0, MAX_CACHED_NOTIFICATIONS);
        });
      },
      () => undefined
    );

    return unsub;
  }, [canUseNotifications, db, user, toast]);

  const markNotificationsRead = useCallback(
    async (ids: string[]) => {
      if (!canUseNotifications || !ids.length) return;
      const uniqueIds = Array.from(new Set(ids));
      setNotifications((prev) => prev.map((n) => (uniqueIds.includes(n.id) ? { ...n, read: true } : n)));
      try {
        await socialPost("/api/notifications/mark-read", { ids: uniqueIds });
      } catch (error) {
        console.warn("Failed to mark notifications read", error);
      }
    },
    [canUseNotifications]
  );

  const markAllRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (!unreadIds.length) return;
    await markNotificationsRead(unreadIds);
  }, [notifications, markNotificationsRead]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read && n.type !== "chat-entry").length,
    [notifications]
  );

  const value = useMemo<NotificationsContextValue>(
    () => ({
      notifications,
      unreadCount,
      isLoading,
      prefs,
      updatePrefs,
      refreshNotifications,
      markNotificationsRead,
      markAllRead,
    }),
    [notifications, unreadCount, isLoading, prefs, updatePrefs, refreshNotifications, markNotificationsRead, markAllRead]
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export const useNotifications = () => {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error("useNotifications must be used within a NotificationsProvider");
  }
  return context;
};
