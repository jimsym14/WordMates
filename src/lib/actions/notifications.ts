'use server';

import { adminDb } from '@/lib/firebase-admin';
import { NOTIFICATIONS_COLLECTION } from '@/lib/social/constants';
import { enqueueNotification } from '@/lib/social/notifications';
import { resolveUserFromToken } from '@/lib/social/auth';
import { FieldValue } from 'firebase-admin/firestore';

async function requireUser(authToken: string) {
    const user = await resolveUserFromToken(authToken);
    if (!user) {
        throw new Error('Unauthorized');
    }
    return user;
}

export async function markNotificationReadAction(notificationId: string, authToken: string) {
    const user = await requireUser(authToken);
    const docRef = adminDb.collection(NOTIFICATIONS_COLLECTION).doc(notificationId);
    const doc = await docRef.get();

    if (!doc.exists) return;
    const data = doc.data();

    if (data?.userId !== user.uid) {
        throw new Error('Unauthorized');
    }

    await docRef.update({
        read: true,
        updatedAt: FieldValue.serverTimestamp(),
    });
}

export async function sendGameInviteAction(friendId: string, lobbyId: string, passcode: string | null | undefined, authToken: string) {
    const user = await requireUser(authToken);

    let multiplayerMode: string | null = null;
    let ranked = false;
    let wordLength: number | null = null;
    try {
        const snap = await adminDb.collection('games').doc(lobbyId).get();
        if (snap.exists) {
            const g = snap.data() as { multiplayerMode?: string | null; ranked?: boolean; wordLength?: number } | undefined;
            multiplayerMode = g?.multiplayerMode ?? null;
            ranked = Boolean(g?.ranked);
            wordLength = typeof g?.wordLength === 'number' ? g.wordLength : null;
        }
    } catch {
        // Proceed with defaults if lookup fails transiently.
    }

    await enqueueNotification({
        userId: friendId,
        type: 'game-invite',
        payload: {
            from: user.uid,
            fromDisplayName: user.displayName || 'A friend',
            lobbyId,
            passcode,
            gameType: 'multiplayer',
            multiplayerMode,
            ranked,
            wordLength,
        },
    });
}

export async function notifyLobbyJoinedAction(lobbyId: string, authToken: string) {
    const user = await requireUser(authToken);
    const snap = await adminDb.collection('games').doc(lobbyId).get();
    if (!snap.exists) return;
    const g = snap.data() as { creatorId?: string; ranked?: boolean; multiplayerMode?: string } | undefined;
    const creatorId = g?.creatorId;
    if (!creatorId || creatorId === user.uid) return;
    const label = g?.ranked ? 'ranked' : g?.multiplayerMode === 'co-op' ? 'co-op' : '1v1';
    await enqueueNotification({
        userId: creatorId,
        type: 'match-update',
        payload: {
            from: user.uid,
            fromDisplayName: user.displayName || 'A player',
            lobbyId,
            title: 'Opponent joined!',
            summary: `${user.displayName || 'A player'} joined your ${label} lobby!`,
        },
    });
}
