'use client';

import { useEffect, useRef, useState } from 'react';
import { ref, onValue, set, onDisconnect, serverTimestamp, remove } from 'firebase/database';
import { useFirebase } from '@/components/firebase-provider';

export type GamePresenceUser = {
    userId: string;
    online: boolean;
    focused: boolean;
    lastSeen: number;
};

export function useGamePresence(gameId: string | null) {
    const { rtdb, user } = useFirebase();
    const [activePlayers, setActivePlayers] = useState<GamePresenceUser[]>([]);
    const [connected, setConnected] = useState(true);
    const [loading, setLoading] = useState(true);
    const hasConnectedOnceRef = useRef(false);

    useEffect(() => {
        if (!rtdb || !gameId || !user) {
            setLoading(false);
            return;
        }

        const presenceRef = ref(rtdb, `games/${gameId}/presence/${user.uid}`);
        const gamePresenceRef = ref(rtdb, `games/${gameId}/presence`);
        const connectedRef = ref(rtdb, '.info/connected');

        const writePresence = (isFocused: boolean) => {
            onDisconnect(presenceRef)
                .remove()
                .then(() =>
                    set(presenceRef, {
                        online: true,
                        focused: isFocused,
                        lastSeen: serverTimestamp(),
                    })
                )
                .catch(() => {});
        };

        const leave = () => {
            remove(presenceRef).catch(() => {});
        };

        // Re-arm onDisconnect & presence whenever RTDB connects or reconnects after a drop.
        // Never emit disconnected before the very first connect unless the browser itself is offline.
        const unsubConn = onValue(
            connectedRef,
            (snap) => {
                const isUp = Boolean(snap.val());
                if (isUp) {
                    hasConnectedOnceRef.current = true;
                    setConnected(true);
                    writePresence(document.visibilityState === 'visible');
                } else if (hasConnectedOnceRef.current || (typeof navigator !== 'undefined' && !navigator.onLine)) {
                    setConnected(false);
                }
            },
            () => {}
        );

        const onVis = () => {
            writePresence(document.visibilityState === 'visible');
        };
        const onPageShow = () => {
            writePresence(document.visibilityState === 'visible');
        };

        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('pagehide', leave);
        window.addEventListener('pageshow', onPageShow);

        // Listen for all players in this game
        const unsubscribe = onValue(gamePresenceRef, (snapshot) => {
            const data = snapshot.val() as Record<string, { online?: boolean; focused?: boolean; lastSeen?: number }> | null;

            if (!data) {
                setActivePlayers([]);
            } else {
                const players = Object.entries(data).map(([userId, presence]) => ({
                    userId,
                    online: Boolean(presence?.online),
                    focused: Boolean(presence?.online) && presence?.focused !== false,
                    lastSeen: presence?.lastSeen ?? 0,
                }));
                setActivePlayers(players);
            }
            setLoading(false);
        });

        return () => {
            document.removeEventListener('visibilitychange', onVis);
            window.removeEventListener('pagehide', leave);
            window.removeEventListener('pageshow', onPageShow);
            unsubConn();
            unsubscribe();
            leave();
            onDisconnect(presenceRef).cancel().catch(() => {});
        };
    }, [rtdb, gameId, user]);

    return {
        activePlayers,
        connected,
        loading,
        isOpponentOnline: (opponentId: string) => activePlayers.some((p) => p.userId === opponentId && p.online),
        isOpponentFocused: (opponentId: string) => activePlayers.some((p) => p.userId === opponentId && p.online && p.focused),
    };
}
