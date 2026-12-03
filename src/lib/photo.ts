import type { User } from 'firebase/auth';

/** An upload, or a Google account picture. Hand-typed links are never shown. */
export const isShownPhoto = (url: unknown): url is string =>
  typeof url === 'string' && (url.startsWith('data:image/') || /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//i.test(url));

/**
 * The only two pictures a profile may show: one you uploaded (stored inline as a
 * data URL), otherwise the one that came with your Google account. Anything else
 * left on a profile, like a hand-typed link, is ignored.
 */
export function resolvePhoto(stored: string | null | undefined, user: User): string | null {
  if (stored?.startsWith('data:image/')) return stored;
  return user.providerData.find((p) => p.providerId === 'google.com')?.photoURL ?? null;
}
