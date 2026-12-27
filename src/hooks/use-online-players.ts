import { useEffect, useRef, useState } from 'react';
import { FirebaseError } from 'firebase/app';
import { collection, onSnapshot } from 'firebase/firestore';

import { useFirebase } from '@/components/firebase-provider';
import { SESSION_LOCK_COLLECTION, SESSION_STALE_MS } from '@/lib/session-lock-constants';

type OnlinePlayersState = {
  count: number | null;
  live: boolean;
};

const initialState: OnlinePlayersState = { count: null, live: false };

export function useOnlinePlayers() {
  const { db, sessionLocksEnabled, sessionStatus } = useFirebase();
  const [state, setState] = useState<OnlinePlayersState>(initialState);
  const docsRef = useRef<{ expiresAt: number; lastSeen: number }[] | null>(null);

  useEffect(() => {
    if (!db || !sessionLocksEnabled || sessionStatus !== 'active') {
      docsRef.current = null;
      Promise.resolve().then(() => setState({ count: null, live: false }));
      return undefined;
    }

    const recount = () => {
      const list = docsRef.current;
      if (!list) return;
      const now = Date.now();
      let active = 0;
      for (const item of list) {
        if (item.expiresAt > now && now - item.lastSeen <= SESSION_STALE_MS * 1.1) {
          active += 1;
        }
      }
      setState((prev) => (prev.live && prev.count === active ? prev : { count: active, live: true }));
    };

    const locksRef = collection(db, SESSION_LOCK_COLLECTION);
    const unsubscribe = onSnapshot(
      locksRef,
      (snapshot) => {
        const next: { expiresAt: number; lastSeen: number }[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          next.push({
            expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : 0,
            lastSeen: typeof data.lastSeenAtMillis === 'number' ? data.lastSeenAtMillis : 0,
          });
        });
        docsRef.current = next;
        recount();
      },
      (error) => {
        if (error instanceof FirebaseError && error.code === 'permission-denied') {
          console.warn('Skipping players online live view due to Firestore permissions');
          docsRef.current = null;
          setState({ count: null, live: false });
        } else {
          console.error('Players online listener failed', error);
        }
      }
    );

    const timer = window.setInterval(recount, 30_000);
    return () => {
      window.clearInterval(timer);
      unsubscribe();
    };
  }, [db, sessionLocksEnabled, sessionStatus]);

  return state;
}
