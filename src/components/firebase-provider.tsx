'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { FirebaseApp } from 'firebase/app';
import { FirebaseError } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import { disablePush } from '@/lib/push/client';
import {
  browserLocalPersistence,
  onAuthStateChanged,
  setPersistence,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import type { Database } from 'firebase/database';
import { ref, onValue, set, onDisconnect, serverTimestamp } from 'firebase/database';

import { initializeFirebase } from '@/lib/firebase';
import { DEFAULT_PREFERENCES, type AuthProviderType, type UserPreferences, type UserProfile } from '@/types/user';
import { updatePreferences as updateProfilePrefs, upsertProfile } from '@/lib/profiles';
import { resolvePhoto } from '@/lib/photo';
import {
  clearGuestSession,
  GUEST_SESSION_EVENT,
  hydrateGuestProfileFromSession,
} from '@/lib/guest-session';
import {
  claimSessionLock,
  heartbeatSessionLock,
  releaseSessionLock,
  type SessionLockDoc,
} from '@/lib/session-lock';
import { SESSION_HEARTBEAT_MS, SESSION_LOCK_COLLECTION } from '@/lib/session-lock-constants';
import { describeThisDevice, getDeviceId } from '@/lib/device';
import { SESSION_REPLACED_EVENT, setSocialAuthTokenProvider, setSocialSessionId } from '@/lib/social-client';

const firebaseSingleton = initializeFirebase();
/** How often a visible tab re-stamps its presence. Readers treat older than ~2.5 beats as offline. */
export const PRESENCE_BEAT_MS = 25_000;
const SESSION_LOCKS_STORAGE_KEY = 'wordmates.sessionLocksSilencedAt';
const SESSION_LOCKS_TOAST_SILENCE_MS = 12 * 60 * 60 * 1000;

const deriveAuthProvider = (user: User): AuthProviderType => {
  if (user.isAnonymous) return 'guest';
  return user.providerData.some((provider) => provider.providerId === 'google.com') ? 'google' : 'password';
};

const deriveFallbackUsername = (user: User): string => {
  const raw = user.displayName ?? user.email?.split('@')[0] ?? 'wordmate';
  const normalized = raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/^[._-]+|[._-]+$/g, '');
  const base = (normalized.length >= 3 ? normalized : 'wordmate').slice(0, 14);
  const suffix = user.uid.slice(0, 6).toLowerCase();
  return `${base}${suffix}`.slice(0, 20);
};

const generateSessionId = () => {
  const uuidFn = typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function'
    ? globalThis.crypto.randomUUID.bind(globalThis.crypto)
    : null;
  if (uuidFn) {
    try {
      return uuidFn();
    } catch {
      // Fall through to math-based fallback below.
    }
  }
  // Simple RFC4122-ish fallback; good enough for client-side uniqueness.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0;
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
};

/** blocked: another device is playing; replaced: it took over from us; error: couldn't check. */
export type SessionStatus = 'idle' | 'pending' | 'active' | 'blocked' | 'replaced' | 'error';

interface FirebaseContextType {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  rtdb: Database | null;
  user: User | null;
  userId: string | null;
  profile: UserProfile | null;
  isAuthReady: boolean;
  isProfileLoading: boolean;
  signOut: () => Promise<void>;
  savePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
  sessionStatus: SessionStatus;
  sessionConflict: SessionLockDoc | null;
  retrySessionClaim: (force?: boolean) => void;
  sessionLocksEnabled: boolean;
}

const FirebaseContext = createContext<FirebaseContextType | undefined>(undefined);

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>('idle');
  const [sessionConflict, setSessionConflict] = useState<SessionLockDoc | null>(null);
  const [sessionLocksDisabled, setSessionLocksDisabled] = useState(false);
  const [sessionLocksPrefReady, setSessionLocksPrefReady] = useState(false);
  const presenceOfflineRef = useRef<(() => Promise<void>) | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lockUnsubRef = useRef<(() => void) | null>(null);
  const activeUidRef = useRef<string | null>(null);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const sessionDisableToastShownRef = useRef(false);
  const profileProvisioningRef = useRef<Set<string>>(new Set());

  const { app, auth, db, rtdb } = firebaseSingleton;

  const stopHeartbeat = useCallback(() => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  }, []);

  const releaseSessionLockIfNeeded = useCallback(async () => {
    const uid = activeUidRef.current;
    const sessionId = sessionIdRef.current;
    stopHeartbeat();
    if (!db || !uid || !sessionId) {
      sessionIdRef.current = null;
      activeUidRef.current = null;
      return;
    }

    try {
      await releaseSessionLock(db, uid, sessionId);
    } catch (error) {
      console.error('Failed to release session lock', error);
    } finally {
      sessionIdRef.current = null;
      activeUidRef.current = null;
    }
  }, [db, stopHeartbeat]);

  const [nextClaimForced, setNextClaimForced] = useState(false);

  const retrySessionClaim = useCallback((force = false) => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(SESSION_LOCKS_STORAGE_KEY);
    }
    sessionDisableToastShownRef.current = false;
    setSessionLocksDisabled(false);
    setNextClaimForced(force);
    setSessionAttempt((attempt) => attempt + 1);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setSessionLocksPrefReady(true);
      return;
    }
    const stored = window.localStorage.getItem(SESSION_LOCKS_STORAGE_KEY);
    if (stored) {
      const silencedAt = Number(stored);
      const isSilenced = Number.isFinite(silencedAt) && Date.now() - silencedAt < SESSION_LOCKS_TOAST_SILENCE_MS;
      if (isSilenced) {
        setSessionLocksDisabled(true);
        sessionDisableToastShownRef.current = true;
      } else {
        window.localStorage.removeItem(SESSION_LOCKS_STORAGE_KEY);
      }
    }
    setSessionLocksPrefReady(true);
  }, []);

  useEffect(() => {
    if (!auth) return;
    setPersistence(auth, browserLocalPersistence).catch((error) => {
      console.error('Failed to configure auth persistence', error);
    });
  }, [auth]);

  useEffect(() => {
    if (!auth) return;

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        clearGuestSession();
        setProfile(null);
        setProfileReady(false);
      } else {
        setProfileReady(false);
      }
      setIsAuthReady(true);
    });

    return () => unsubscribe();
  }, [auth]);

  useEffect(() => {
    if (!user) {
      setSocialAuthTokenProvider(null);
      return;
    }

    setSocialAuthTokenProvider(() => user.getIdToken());
    return () => {
      setSocialAuthTokenProvider(null);
    };
  }, [user]);

  /** Another device or tab took the account: pause here and say where it went. */
  const markReplaced = useCallback((lock: SessionLockDoc | null) => {
    stopHeartbeat();
    lockUnsubRef.current?.();
    lockUnsubRef.current = null;
    // The lock isn't ours any more, so leaving must not release it.
    sessionIdRef.current = null;
    setSocialSessionId(null);
    setSessionConflict(lock);
    setSessionStatus('replaced');
  }, [stopHeartbeat]);

  /** Re-stamp the lock; only a lock that moved elsewhere stops this session. */
  const beat = useCallback(() => {
    const uid = activeUidRef.current;
    const sessionId = sessionIdRef.current;
    if (!db || !uid || !sessionId) return;
    heartbeatSessionLock(db, uid, sessionId).catch((error: unknown) => {
      if (sessionIdRef.current !== sessionId) return;
      const message = error instanceof Error ? error.message : '';
      if (message === 'Session lock lost') {
        markReplaced(null);
      } else if (message === 'Session lock missing') {
        // Released or expired while we were away: take it back quietly.
        setNextClaimForced(false);
        setSessionAttempt((attempt) => attempt + 1);
      }
      // Anything else is the network; the next beat tries again.
    });
  }, [db, markReplaced]);

  useEffect(() => {
    if (!sessionLocksPrefReady) return;
    if (!user || user.isAnonymous || !db || sessionLocksDisabled) {
      releaseSessionLockIfNeeded();
      setSessionStatus('active');
      setSessionConflict(null);
      return;
    }

    let cancelled = false;
    const sessionId = generateSessionId();
    sessionIdRef.current = sessionId;
    activeUidRef.current = user.uid;
    setSessionStatus((prev) => (prev === 'active' ? prev : 'pending'));

    const device = describeThisDevice();
    const metadata = {
      deviceLabel: device.label,
      deviceKind: device.kind,
      deviceId: getDeviceId(),
      origin: typeof window === 'undefined' ? 'server' : window.location.origin,
    };

    const granted = () => {
      if (cancelled) return;
      setSessionStatus('active');
      setSessionConflict(null);
      setSocialSessionId(sessionId);
      if (typeof window === 'undefined') return;
      heartbeatRef.current = setInterval(beat, SESSION_HEARTBEAT_MS);
      // Hear about a takeover the moment it happens, not on the next beat.
      lockUnsubRef.current = onSnapshot(
        doc(db, SESSION_LOCK_COLLECTION, user.uid),
        { includeMetadataChanges: false },
        (snap) => {
          if (cancelled || snap.metadata.fromCache || !snap.exists()) return;
          const lock = snap.data() as SessionLockDoc;
          if (lock.sessionId !== sessionId && sessionIdRef.current === sessionId) {
            markReplaced(lock);
          }
        },
        () => undefined
      );
    };

    const claim = (force: boolean): Promise<void> =>
      claimSessionLock(db, user.uid, sessionId, metadata, force).then((result) => {
        if (cancelled) return;
        if (result.status === 'granted') {
          granted();
          return;
        }
        // Another tab of this same browser: just take over, it will show why.
        if (!force && result.lock.deviceId && result.lock.deviceId === metadata.deviceId) {
          return claim(true);
        }
        sessionIdRef.current = null;
        setSessionStatus('blocked');
        setSessionConflict(result.lock);
      });

    claim(nextClaimForced).catch((error: unknown) => {
      if (cancelled) return;
      console.error('Failed to claim session lock', error);
      if (error instanceof FirebaseError && error.code === 'permission-denied') {
        setSessionLocksDisabled(true);
        sessionIdRef.current = null;
        activeUidRef.current = null;
        setSessionStatus('active');
        setSessionConflict(null);
        if (!sessionDisableToastShownRef.current) {
          sessionDisableToastShownRef.current = true;
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(SESSION_LOCKS_STORAGE_KEY, String(Date.now()));
          }
        }
        return;
      }
      sessionIdRef.current = null;
      setSessionStatus('error');
      setSessionConflict(null);
    });

    return () => {
      cancelled = true;
      lockUnsubRef.current?.();
      lockUnsubRef.current = null;
      setSocialSessionId(null);
      releaseSessionLockIfNeeded();
    };
  }, [auth, beat, db, markReplaced, nextClaimForced, releaseSessionLockIfNeeded, sessionAttempt, sessionLocksDisabled, sessionLocksPrefReady, stopHeartbeat, user]);

  // The server turned a request away because another device holds the account.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onReplaced = () => beat();
    window.addEventListener(SESSION_REPLACED_EVENT, onReplaced);
    window.addEventListener('online', onReplaced);
    return () => {
      window.removeEventListener(SESSION_REPLACED_EVENT, onReplaced);
      window.removeEventListener('online', onReplaced);
    };
  }, [beat]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePageHide = () => {
      releaseSessionLockIfNeeded();
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted || (!sessionIdRef.current && user && !user.isAnonymous && !sessionLocksDisabled)) {
        setNextClaimForced(false);
        setSessionAttempt((attempt) => attempt + 1);
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('beforeunload', handlePageHide);
    };
  }, [releaseSessionLockIfNeeded, sessionLocksDisabled, user]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (!sessionIdRef.current && user && !user.isAnonymous && !sessionLocksDisabled) {
        setNextClaimForced(false);
        setSessionAttempt((attempt) => attempt + 1);
        return;
      }
      beat();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [beat, sessionLocksDisabled, user]);

  useEffect(() => {
    if (!user) return;

    if (user.isAnonymous) {
      const applyGuestProfile = () => {
        setProfile(hydrateGuestProfileFromSession(user.uid));
        setProfileReady(true);
      };

      applyGuestProfile();

      window.addEventListener(GUEST_SESSION_EVENT, applyGuestProfile);
      return () => {
        window.removeEventListener(GUEST_SESSION_EVENT, applyGuestProfile);
        setProfile(null);
        setProfileReady(false);
      };
    }

    if (!db) return;

    const profileRef = doc(db, 'profiles', user.uid);
    const unsubscribe = onSnapshot(
      profileRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data() as UserProfile;
          const photoURL = resolvePhoto(data.photoURL, user);
          setProfile({ ...data, photoURL });
          setProfileReady(true);
          profileProvisioningRef.current.delete(user.uid);
          // Repair a stale link on the stored profile, so other players see the right picture too.
          if (!snapshot.metadata.fromCache && photoURL !== (data.photoURL ?? null)) {
            void updateDoc(profileRef, { photoURL }).catch((error) => console.error('Failed to repair profile picture', error));
          }
          return;
        }

        const fallbackUsername = deriveFallbackUsername(user);
        const provisionalProfile: UserProfile = {
          uid: user.uid,
          username: fallbackUsername,
          usernameLower: fallbackUsername.toLowerCase(),
          authProvider: deriveAuthProvider(user),
          email: user.email,
          photoURL: resolvePhoto(null, user),
          preferences: DEFAULT_PREFERENCES,
        };

        setProfile(provisionalProfile);
        setProfileReady(true);

        if (profileProvisioningRef.current.has(user.uid)) {
          return;
        }

        profileProvisioningRef.current.add(user.uid);
        void upsertProfile(db, user.uid, {
          username: fallbackUsername,
          authProvider: provisionalProfile.authProvider,
          email: user.email,
          photoURL: resolvePhoto(null, user),
          preferences: DEFAULT_PREFERENCES,
        })
          .then(() => undefined)
          .catch((error) => {
          console.error('Failed to auto-create missing profile', error);
          profileProvisioningRef.current.delete(user.uid);
        });
      },
      (error) => {
        console.error('Failed to watch profile', error);
        setProfile(null);
        setProfileReady(true);
      }
    );

    return () => {
      unsubscribe();
      setProfile(null);
      setProfileReady(false);
    };
  }, [db, user]);

  useEffect(() => {
    if (!user || user.isAnonymous || profileReady) return;

    const timeoutId = window.setTimeout(() => {
      setProfile((current) => {
        if (current) return current;

        const fallbackUsername = deriveFallbackUsername(user);
        const fallbackProfile: UserProfile = {
          uid: user.uid,
          username: fallbackUsername,
          usernameLower: fallbackUsername.toLowerCase(),
          authProvider: deriveAuthProvider(user),
          email: user.email,
          photoURL: resolvePhoto(null, user),
          preferences: DEFAULT_PREFERENCES,
        };

        if (db && !profileProvisioningRef.current.has(user.uid)) {
          profileProvisioningRef.current.add(user.uid);
          void upsertProfile(db, user.uid, {
            username: fallbackUsername,
            authProvider: fallbackProfile.authProvider,
            email: user.email,
            photoURL: resolvePhoto(null, user),
            preferences: DEFAULT_PREFERENCES,
          })
            .then(() => undefined)
            .catch((error) => {
            console.error('Failed to auto-create profile after sync timeout', error);
            profileProvisioningRef.current.delete(user.uid);
          });
        }

        return fallbackProfile;
      });

      setProfileReady(true);
    }, 12000);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [db, profileReady, user]);

  // Presence tracking with Firebase Realtime Database.
  // "online" is only trusted while lastSeen is fresh: we re-stamp it every
  // PRESENCE_BEAT_MS while the tab is visible, so a record left behind by a
  // crashed tab, a denied write or a sign-out goes stale on its own.
  useEffect(() => {
    if (!rtdb || !user || user.isAnonymous) return;

    const connectedRef = ref(rtdb, '.info/connected');
    const presenceRef = ref(rtdb, `presence/${user.uid}`);
    let connected = false;

    const announce = () => {
      if (!connected || document.visibilityState !== 'visible') return;
      void set(presenceRef, { online: true, lastSeen: serverTimestamp() }).catch(() => {});
    };
    const goOffline = () => {
      void set(presenceRef, { online: false, lastSeen: serverTimestamp() }).catch(() => {});
    };

    const unsubscribe = onValue(connectedRef, (snapshot) => {
      connected = snapshot.val() === true;
      if (!connected) return;
      // Register the offline write first, then announce: if the tab dies in between,
      // the server still flips us to offline.
      onDisconnect(presenceRef)
        .set({ online: false, lastSeen: serverTimestamp() })
        .then(announce)
        .catch((error) => console.warn('Presence unavailable (check RTDB rules for /presence)', error));
    });

    const beat = window.setInterval(announce, PRESENCE_BEAT_MS);
    const onVisibility = () => (document.visibilityState === 'visible' ? announce() : goOffline());
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', goOffline);
    presenceOfflineRef.current = async () => {
      await set(presenceRef, { online: false, lastSeen: serverTimestamp() }).catch(() => {});
      await onDisconnect(presenceRef).cancel().catch(() => {});
    };

    return () => {
      unsubscribe();
      window.clearInterval(beat);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', goOffline);
      presenceOfflineRef.current = null;
      goOffline();
    };
  }, [rtdb, user]);

  const handleSignOut = useCallback(async () => {
    // Run presence, push, and session-lock cleanup in parallel with a tight timeout
    // so an unreachable RTDB/Firestore connection can never block logging out.
    const cleanup = Promise.allSettled([
      Promise.resolve().then(() => presenceOfflineRef.current?.()),
      disablePush().catch((error) => console.warn('Failed to turn off push', error)),
      releaseSessionLockIfNeeded(),
    ]);
    await Promise.race([
      cleanup,
      new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
    ]);

    stopHeartbeat();
    lockUnsubRef.current?.();
    lockUnsubRef.current = null;
    sessionIdRef.current = null;
    activeUidRef.current = null;
    setSocialSessionId(null);
    clearGuestSession();

    try {
      if (auth) {
        await firebaseSignOut(auth);
      }
    } catch (error) {
      console.error('Firebase signOut failed', error);
    } finally {
      setUser(null);
      setProfile(null);
      setProfileReady(false);
    }
  }, [auth, releaseSessionLockIfNeeded, stopHeartbeat]);

  const handleSavePreferences = useCallback(
    async (prefs: Partial<UserPreferences>) => {
      if (!db || !user) return;
      try {
        await updateProfilePrefs(db, user.uid, prefs);
      } catch (error) {
        console.error('Failed to persist preferences', error);
      }
    },
    [db, user]
  );

  const value = useMemo<FirebaseContextType>(
    () => ({
      app,
      auth,
      db,
      rtdb,
      user,
      userId: user?.uid ?? null,
      profile,
      isAuthReady,
      isProfileLoading: Boolean(user && !profileReady && sessionStatus !== 'blocked' && sessionStatus !== 'replaced' && sessionStatus !== 'error'),
      signOut: handleSignOut,
      savePreferences: handleSavePreferences,
      sessionStatus,
      sessionConflict,
      retrySessionClaim,
      sessionLocksEnabled: !sessionLocksDisabled,
    }),
    [
      app,
      auth,
      db,
      rtdb,
      user,
      profile,
      profileReady,
      isAuthReady,
      sessionStatus,
      sessionConflict,
      handleSignOut,
      handleSavePreferences,
      retrySessionClaim,
      sessionLocksDisabled,
    ]
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}

export const useFirebase = () => {
  const context = useContext(FirebaseContext);
  if (context === undefined) {
    throw new Error('useFirebase must be used within a FirebaseProvider');
  }
  return context;
};
