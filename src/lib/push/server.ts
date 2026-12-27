import { createHash } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import webpush from 'web-push';

import { adminDb, adminRtdb } from '@/lib/firebase-admin';
import { categoryForNotificationType, mergeNotificationPrefs } from '@/lib/notifications/prefs';
import { FRIENDSHIPS_COLLECTION, type NotificationType } from '@/lib/social/constants';
import { ApiError } from '@/lib/social/errors';
import { buildFriendshipId } from '@/lib/social/utils';

import { pushActor, pushMessage } from './message';

const SUBSCRIPTIONS = 'push_subscriptions';
const MAX_DEVICES = 10;
const CONTACT = 'https://wordmates.vercel.app';

/** The server posts to whatever endpoint it is given, so only real push services get in. */
const PUSH_HOSTS = ['fcm.googleapis.com', 'push.apple.com', 'push.services.mozilla.com', 'notify.windows.com'];

const isPushEndpoint = (value: string) => {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.port &&
      PUSH_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
    );
  } catch {
    return false;
  }
};

const subscriptionRef = (endpoint: string) =>
  adminDb.collection(SUBSCRIPTIONS).doc(createHash('sha256').update(endpoint).digest('hex'));

export const savePushSubscription = async (userId: string, input: unknown) => {
  const sub = input as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  if (
    typeof endpoint !== 'string' ||
    endpoint.length > 1000 ||
    !isPushEndpoint(endpoint) ||
    typeof p256dh !== 'string' ||
    typeof auth !== 'string' ||
    p256dh.length > 200 ||
    auth.length > 100
  ) {
    throw new ApiError(400, 'That subscription is not valid', { code: 'invalid_subscription' });
  }
  // One document per device: signing in as someone else moves the device to them.
  await subscriptionRef(endpoint).set({
    userId,
    endpoint,
    keys: { p256dh, auth },
    updatedAt: FieldValue.serverTimestamp(),
  });
};

export const removePushSubscription = async (userId: string, endpoint: unknown) => {
  if (typeof endpoint !== 'string' || !endpoint) return;
  const ref = subscriptionRef(endpoint);
  const snapshot = await ref.get();
  if (snapshot.exists && snapshot.data()?.userId === userId) await ref.delete();
};

const readProfileData = async (uid: string | null) => {
  if (!uid) return null;
  const snapshot = await adminDb.collection('profiles').doc(uid).get();
  return snapshot.exists ? (snapshot.data() as Record<string, unknown>) : null;
};

const areFriends = async (a: string, b: string) =>
  (await adminDb.collection(FRIENDSHIPS_COLLECTION).doc(buildFriendshipId(a, b)).get()).exists;

const isUserActivelyOnline = async (uid: string) => {
  try {
    if (adminRtdb) {
      const snap = await adminRtdb.ref(`presence/${uid}`).get();
      const val = snap.val() as { online?: boolean; lastSeen?: number } | null;
      if (val?.online && typeof val.lastSeen === 'number' && Date.now() - val.lastSeen < 65_000) {
        return true;
      }
    }
    const lockSnap = await adminDb.collection('sessionLocks').doc(uid).get();
    if (lockSnap.exists) {
      const lock = lockSnap.data() as { expiresAt?: number } | undefined;
      if (typeof lock?.expiresAt === 'number' && lock.expiresAt > Date.now()) {
        return true;
      }
    }
  } catch {
    // Non-fatal: fall through and deliver push.
  }
  return false;
};

/** Buzz every device of a player. Never throws: a failed push must not fail the action behind it. */
export const sendPush = async (userId: string, type: NotificationType, payload: Record<string, unknown>) => {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return;

  try {
    const actor = pushActor(payload);
    if (actor === userId) return; // no buzz for your own doing
    // Anyone can name a player in an invite, so only a friend's invite reaches the lock screen.
    if (type === 'game-invite' && !(actor && (await areFriends(actor, userId)))) return;

    const [recipientProfile, actorProfile] = await Promise.all([
      readProfileData(userId),
      actor ? readProfileData(actor) : Promise.resolve(null),
    ]);

    const rawPrefs = (recipientProfile?.preferences as { notifications?: unknown } | undefined)?.notifications;
    const prefs = mergeNotificationPrefs(rawPrefs);
    const cat = categoryForNotificationType(type);
    if (cat && !prefs.categories[cat].push) return;

    if (prefs.suppressPushWhenActive && (await isUserActivelyOnline(userId))) {
      return;
    }

    const devices = await adminDb.collection(SUBSCRIPTIONS).where('userId', '==', userId).limit(MAX_DEVICES).get();
    if (devices.empty) return;

    const actorName = (actorProfile?.username as string | undefined) ?? 'A friend';
    const message = pushMessage(type, payload, actorName);
    if (!message) return;

    await Promise.all(
      devices.docs.map(async (device) => {
        const { endpoint, keys } = device.data() as { endpoint: string; keys: { p256dh: string; auth: string } };
        try {
          await webpush.sendNotification({ endpoint, keys }, JSON.stringify(message), {
            vapidDetails: { subject: CONTACT, publicKey, privateKey },
            TTL: 60 * 60 * 12,
            urgency: 'high',
            timeout: 5000,
          });
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) await device.ref.delete();
          else console.warn('Push failed', status ?? error);
        }
      })
    );
  } catch (error) {
    console.warn('Push skipped', error);
  }
};
