export type DeviceKind = 'phone' | 'tablet' | 'desktop';

export type DeviceInfo = {
  /** e.g. "Safari on iPhone", "Chrome on Mac". */
  label: string;
  kind: DeviceKind;
};

const DEVICE_ID_KEY = 'wordmates.deviceId';

const randomId = () => {
  try {
    return globalThis.crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
};

/**
 * A stable id for this browser, shared by all its tabs. Lets a second tab
 * take over from the first without asking, while another device has to.
 */
export function getDeviceId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const stored = window.localStorage.getItem(DEVICE_ID_KEY);
    if (stored) return stored;
    const id = randomId();
    window.localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return 'no-storage';
  }
}

/** A short, human name for a browser from its user agent. */
export function describeDevice(ua: string, touchPoints = 0): DeviceInfo {
  const s = ua || '';

  // iPadOS reports itself as a Mac; touch support gives it away.
  const iPad = /iPad/.test(s) || (/Macintosh/.test(s) && touchPoints > 1);
  const os = iPad
    ? 'iPad'
    : /iPhone|iPod/.test(s)
      ? 'iPhone'
      : /Android/.test(s)
        ? 'Android'
        : /CrOS/.test(s)
          ? 'Chromebook'
          : /Mac OS X|Macintosh/.test(s)
            ? 'Mac'
            : /Windows/.test(s)
              ? 'Windows'
              : /Linux/.test(s)
                ? 'Linux'
                : null;

  const browser = /EdgA?\/|Edg\//.test(s)
    ? 'Edge'
    : /OPR\/|Opera/.test(s)
      ? 'Opera'
      : /SamsungBrowser/.test(s)
        ? 'Samsung Internet'
        : /Firefox\/|FxiOS/.test(s)
          ? 'Firefox'
          : /Chrome\/|CriOS/.test(s)
            ? 'Chrome'
            : /Safari\//.test(s)
              ? 'Safari'
              : null;

  const kind: DeviceKind = iPad || (/Android/.test(s) && !/Mobile/.test(s)) ? 'tablet' : /iPhone|iPod|Mobile/.test(s) ? 'phone' : 'desktop';
  const label = browser && os ? `${browser} on ${os}` : os ?? browser ?? 'another device';
  return { label, kind };
}

export function describeThisDevice(): DeviceInfo {
  if (typeof navigator === 'undefined') return { label: 'this device', kind: 'desktop' };
  return describeDevice(navigator.userAgent, navigator.maxTouchPoints ?? 0);
}
