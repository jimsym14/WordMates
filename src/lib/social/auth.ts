import type { DecodedIdToken } from 'firebase-admin/auth';
import { NextRequest } from 'next/server';

import { adminAuth, adminDb } from '@/lib/firebase-admin';

import { SESSION_ACTIVE_GRACE_MS, SESSION_LOCK_COLLECTION, SESSION_STALE_MS } from '@/lib/session-lock-constants';

import { ApiError } from './errors';
import type { RequestUser } from './types';

const PROFILES_COLLECTION = 'profiles';
const bearerRegex = /^Bearer\s+(.+)$/i;

const readAuthToken = (request: NextRequest): string | null => {
  const headerToken = request.headers.get('authorization');
  if (headerToken) {
    const match = headerToken.match(bearerRegex);
    if (match?.[1]) {
      return match[1].trim();
    }
  }

  const directHeader = request.headers.get('x-firebase-token');
  if (directHeader) {
    return directHeader.trim();
  }

  const sessionCookie = request.cookies.get('__session')?.value;
  if (sessionCookie) {
    return sessionCookie;
  }

  return null;
};

const fetchProfile = async (uid: string) => {
  try {
    const snapshot = await adminDb.collection(PROFILES_COLLECTION).doc(uid).get();
    if (!snapshot.exists) return null;
    return snapshot.data() as { username?: string; displayName?: string; authProvider?: string };
  } catch (error) {
    console.error('Failed to load profile', uid, error);
    return null;
  }
};

const deriveIsGuest = (decoded: DecodedIdToken, authProvider?: string | null) => {
  if (authProvider) {
    return authProvider === 'guest';
  }
  const providerId = decoded.firebase?.sign_in_provider;
  return providerId === 'anonymous';
};

/** A guest's self-chosen handle from the request header, trimmed to something name-like. */
const readGuestName = (request: NextRequest) => {
  const raw = request.headers.get('x-guest-name');
  if (!raw) return null;
  try {
    const name = decodeURIComponent(raw).trim().replace(/[\u0000-\u001f]/g, '').slice(0, 24);
    return name || null;
  } catch {
    return null;
  }
};

export const resolveUserFromToken = async (token: string | null, guestName?: string | null): Promise<RequestUser | null> => {
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token, true);
    const profile = await fetchProfile(decoded.uid);
    const isGuest = deriveIsGuest(decoded, profile?.authProvider ?? null);
    // Guests keep their handle on their device only; use the one they sent rather than their uid.
    const fallbackName = isGuest ? guestName ?? 'Guest' : null;
    return {
      uid: decoded.uid,
      username: profile?.username ?? fallbackName ?? decoded.uid,
      displayName: profile?.displayName ?? decoded.name ?? profile?.username ?? fallbackName,
      email: decoded.email ?? null,
      isGuest,
    } satisfies RequestUser;
  } catch (error) {
    console.error('Failed to decode auth token', error);
    return null;
  }
};

export const resolveRequestUser = async (request: NextRequest): Promise<RequestUser | null> => {
  const token = readAuthToken(request);
  return resolveUserFromToken(token, readGuestName(request));
};

const SESSION_HEADER = 'x-wm-session';
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
/** Scores, coins and ranked results: these must come from the device that holds the account. */
const STRICT_PREFIXES = ['/api/play', '/api/ranked', '/api/rewards'];

/**
 * One device plays an account at a time. A write from a tab that lost the
 * account to another device (or a script reusing its token) is turned away.
 */
const assertSessionHolder = async (request: NextRequest, user: RequestUser) => {
  if (user.isGuest || !WRITE_METHODS.has(request.method)) return;
  let lock: { sessionId?: string; lastSeenAtMillis?: number } | undefined;
  try {
    const snap = await adminDb.collection(SESSION_LOCK_COLLECTION).doc(user.uid).get();
    lock = snap.exists ? (snap.data() as typeof lock) : undefined;
  } catch (error) {
    console.error('Session lock check failed', error);
    return;
  }
  if (!lock?.sessionId) return;
  const age = Date.now() - (lock.lastSeenAtMillis ?? 0);
  if (age > SESSION_STALE_MS) return;

  const sent = request.headers.get(SESSION_HEADER);
  const strict = STRICT_PREFIXES.some((prefix) => request.nextUrl.pathname.startsWith(prefix));
  const mismatch = sent ? sent !== lock.sessionId : strict && age <= SESSION_ACTIVE_GRACE_MS;
  if (mismatch) {
    throw new ApiError(409, 'Your account is playing on another device', { code: 'session_replaced' });
  }
};

export const requireRequestUser = async (request: NextRequest): Promise<RequestUser> => {
  const user = await resolveRequestUser(request);
  if (!user) {
    throw new ApiError(401, 'Authentication required');
  }
  await assertSessionHolder(request, user);
  return user;
};
