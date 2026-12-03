import { socialPost, socialRequest } from '@/lib/social-client';

export type PushState = 'unavailable' | 'needs-install' | 'blocked' | 'off' | 'on';

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
const ROUTE = '/api/push/subscribe';

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const register = async () => {
  await navigator.serviceWorker.register('/sw.js');
  return navigator.serviceWorker.ready;
};

const currentSubscription = async () => {
  const registration = await navigator.serviceWorker.getRegistration('/');
  return (await registration?.pushManager.getSubscription()) ?? null;
};

const keyBytes = (base64: string) => {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
};

export const readPushState = async (): Promise<PushState> => {
  if (!PUBLIC_KEY) return 'unavailable';
  // iPhones only offer push to the Home Screen version of a site.
  if (isIos() && !isInstalled()) return 'needs-install';
  if (!supported()) return 'unavailable';
  if (Notification.permission === 'denied') return 'blocked';
  await register();
  return Notification.permission === 'granted' && (await currentSubscription()) ? 'on' : 'off';
};

/** Must be called straight from a tap: browsers refuse to ask for permission otherwise. */
export const enablePush = async (): Promise<PushState> => {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off';
  const registration = await register();
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(PUBLIC_KEY) }));
  try {
    await socialPost(ROUTE, { subscription: subscription.toJSON() });
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
  return 'on';
};

/** Stop buzzing this device. Used by the switch and on sign-out. */
export const disablePush = async () => {
  if (typeof window === 'undefined' || !supported()) return;
  const subscription = await currentSubscription();
  if (!subscription) return;
  const { endpoint } = subscription;
  // Unsubscribing first means the device goes quiet even if the server call fails.
  await subscription.unsubscribe();
  await socialRequest(ROUTE, { method: 'DELETE', body: JSON.stringify({ endpoint }) });
};
