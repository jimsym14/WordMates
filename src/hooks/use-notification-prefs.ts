'use client';

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

import {
  DEFAULT_NOTIFICATION_PREFS,
  NOTIF_PREFS_EVENT,
  NOTIF_PREFS_STORAGE_KEY,
  mergeNotificationPrefs,
  readLocalNotificationPrefs,
  saveLocalNotificationPrefs,
  type NotificationPrefs,
} from '@/lib/notifications/prefs';

const DEFAULT_JSON = JSON.stringify(DEFAULT_NOTIFICATION_PREFS);

const subscribe = (cb: () => void) => {
  window.addEventListener('storage', cb);
  window.addEventListener(NOTIF_PREFS_EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(NOTIF_PREFS_EVENT, cb);
  };
};

/**
 * Local-first reactive notification preferences hook. Works instantly for both
 * guests and signed-in accounts; `NotificationsProvider` hydrates and persists
 * changes to Firestore `profiles/{uid}.preferences.notifications`.
 */
function readRawSnapshot(): string {
  if (typeof window === 'undefined') return DEFAULT_JSON;
  try {
    return window.localStorage.getItem(NOTIF_PREFS_STORAGE_KEY) ?? DEFAULT_JSON;
  } catch {
    return DEFAULT_JSON;
  }
}

export function useNotificationPrefs(
  remotePrefs?: NotificationPrefs | null,
  onPersist?: (next: NotificationPrefs) => void
) {
  const raw = useSyncExternalStore(subscribe, readRawSnapshot, () => DEFAULT_JSON);

  const prefs = useMemo(() => {
    try {
      return mergeNotificationPrefs(JSON.parse(raw));
    } catch {
      return DEFAULT_NOTIFICATION_PREFS;
    }
  }, [raw]);

  useEffect(() => {
    if (!remotePrefs) return;
    const merged = mergeNotificationPrefs(remotePrefs);
    if (JSON.stringify(merged) !== raw) {
      saveLocalNotificationPrefs(merged);
    }
  }, [remotePrefs, raw]);

  const updatePrefs = useCallback(
    (updater: NotificationPrefs | ((prev: NotificationPrefs) => NotificationPrefs)) => {
      const current = readLocalNotificationPrefs();
      const next = mergeNotificationPrefs(typeof updater === 'function' ? updater(current) : updater);
      saveLocalNotificationPrefs(next);
      onPersist?.(next);
      return next;
    },
    [onPersist]
  );

  return { prefs, updatePrefs };
}
