import type { NotificationType } from '@/lib/social/constants';

export type NotificationCategoryKey =
  | 'gameInvites'
  | 'turnAlerts'
  | 'matchUpdates'
  | 'chatMessages'
  | 'friends'
  | 'gifts';

export type InGameNotifMode = 'quiet' | 'standard' | 'off';

export interface NotificationCategoryPref {
  inApp: boolean;
  push: boolean;
}

export interface NotificationPrefs {
  inAppEnabled: boolean;
  inGameMode: InGameNotifMode;
  sound: boolean;
  vibrate: boolean;
  suppressPushWhenActive: boolean;
  categories: Record<NotificationCategoryKey, NotificationCategoryPref>;
  quietHours: {
    enabled: boolean;
    startHour: number;
    endHour: number;
  };
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  inAppEnabled: true,
  inGameMode: 'quiet',
  sound: true,
  vibrate: true,
  suppressPushWhenActive: true,
  categories: {
    gameInvites: { inApp: true, push: true },
    turnAlerts: { inApp: true, push: true },
    matchUpdates: { inApp: true, push: true },
    chatMessages: { inApp: true, push: true },
    friends: { inApp: true, push: true },
    gifts: { inApp: true, push: true },
  },
  quietHours: {
    enabled: false,
    startHour: 23,
    endHour: 8,
  },
};

export const NOTIFICATION_CATEGORY_META: {
  key: NotificationCategoryKey;
  label: string;
  description: string;
}[] = [
  { key: 'gameInvites', label: 'Game invites', description: 'Table invites and challenges from friends.' },
  { key: 'turnAlerts', label: 'Your turn', description: 'When it’s your move in 21Q, Anything, or Classic.' },
  { key: 'matchUpdates', label: 'Match updates', description: 'When someone joins your table or results are ready.' },
  { key: 'chatMessages', label: 'Chat messages', description: 'New messages in friend and match chats.' },
  { key: 'friends', label: 'Friends', description: 'Friend requests and accepted invites.' },
  { key: 'gifts', label: 'Style gifts', description: 'When someone sends you a style pack.' },
];

export function mergeNotificationPrefs(raw: unknown): NotificationPrefs {
  const o = raw && typeof raw === 'object' ? (raw as Partial<NotificationPrefs>) : {};
  const cats = (o.categories && typeof o.categories === 'object' ? o.categories : {}) as Partial<
    Record<NotificationCategoryKey, Partial<NotificationCategoryPref>>
  >;
  const qh = (o.quietHours && typeof o.quietHours === 'object' ? o.quietHours : {}) as Partial<
    NotificationPrefs['quietHours']
  >;
  const clampHour = (h: unknown, fallback: number) => {
    const n = Math.round(Number(h));
    return Number.isFinite(n) ? Math.max(0, Math.min(23, n)) : fallback;
  };
  const mode: InGameNotifMode =
    o.inGameMode === 'standard' || o.inGameMode === 'off' || o.inGameMode === 'quiet'
      ? o.inGameMode
      : DEFAULT_NOTIFICATION_PREFS.inGameMode;

  return {
    inAppEnabled: typeof o.inAppEnabled === 'boolean' ? o.inAppEnabled : DEFAULT_NOTIFICATION_PREFS.inAppEnabled,
    inGameMode: mode,
    sound: typeof o.sound === 'boolean' ? o.sound : DEFAULT_NOTIFICATION_PREFS.sound,
    vibrate: typeof o.vibrate === 'boolean' ? o.vibrate : DEFAULT_NOTIFICATION_PREFS.vibrate,
    suppressPushWhenActive:
      typeof o.suppressPushWhenActive === 'boolean'
        ? o.suppressPushWhenActive
        : DEFAULT_NOTIFICATION_PREFS.suppressPushWhenActive,
    categories: {
      gameInvites: {
        inApp: typeof cats.gameInvites?.inApp === 'boolean' ? cats.gameInvites.inApp : true,
        push: typeof cats.gameInvites?.push === 'boolean' ? cats.gameInvites.push : true,
      },
      turnAlerts: {
        inApp: typeof cats.turnAlerts?.inApp === 'boolean' ? cats.turnAlerts.inApp : true,
        push: typeof cats.turnAlerts?.push === 'boolean' ? cats.turnAlerts.push : true,
      },
      matchUpdates: {
        inApp: typeof cats.matchUpdates?.inApp === 'boolean' ? cats.matchUpdates.inApp : true,
        push: typeof cats.matchUpdates?.push === 'boolean' ? cats.matchUpdates.push : true,
      },
      chatMessages: {
        inApp: typeof cats.chatMessages?.inApp === 'boolean' ? cats.chatMessages.inApp : true,
        push: typeof cats.chatMessages?.push === 'boolean' ? cats.chatMessages.push : true,
      },
      friends: {
        inApp: typeof cats.friends?.inApp === 'boolean' ? cats.friends.inApp : true,
        push: typeof cats.friends?.push === 'boolean' ? cats.friends.push : true,
      },
      gifts: {
        inApp: typeof cats.gifts?.inApp === 'boolean' ? cats.gifts.inApp : true,
        push: typeof cats.gifts?.push === 'boolean' ? cats.gifts.push : true,
      },
    },
    quietHours: {
      enabled: typeof qh.enabled === 'boolean' ? qh.enabled : DEFAULT_NOTIFICATION_PREFS.quietHours.enabled,
      startHour: clampHour(qh.startHour, DEFAULT_NOTIFICATION_PREFS.quietHours.startHour),
      endHour: clampHour(qh.endHour, DEFAULT_NOTIFICATION_PREFS.quietHours.endHour),
    },
  };
}

export function categoryForNotificationType(type: NotificationType | string): NotificationCategoryKey | null {
  switch (type) {
    case 'game-invite':
      return 'gameInvites';
    case 'turn-ready':
      return 'turnAlerts';
    case 'match-update':
      return 'matchUpdates';
    case 'friend-request':
    case 'friend-accept':
      return 'friends';
    case 'pack-gift':
      return 'gifts';
    case 'chat-entry':
      return 'chatMessages';
    default:
      return null;
  }
}

export function isInQuietHours(prefs: NotificationPrefs, now: Date = new Date()): boolean {
  if (!prefs.quietHours.enabled) return false;
  const hour = now.getHours();
  const { startHour, endHour } = prefs.quietHours;
  if (startHour === endHour) return false;
  if (startHour < endHour) {
    return hour >= startHour && hour < endHour;
  }
  return hour >= startHour || hour < endHour;
}

export const NOTIF_PREFS_STORAGE_KEY = 'wm:notif-prefs';
export const NOTIF_PREFS_EVENT = 'wm:notif-prefs';

export function readLocalNotificationPrefs(): NotificationPrefs {
  if (typeof window === 'undefined') return DEFAULT_NOTIFICATION_PREFS;
  try {
    const raw = window.localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
    return raw ? mergeNotificationPrefs(JSON.parse(raw)) : DEFAULT_NOTIFICATION_PREFS;
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export function saveLocalNotificationPrefs(next: NotificationPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(NOTIF_PREFS_EVENT));
  } catch {
    /* storage blocked */
  }
}
