'use client';

import { useState } from 'react';

import { SessionScreen, type SessionScreenMode } from '@/components/session-screen';
import { getDeviceId } from '@/lib/device';
import type { SessionLockDoc } from '@/lib/session-lock';

/** Dev preview of the one-device-at-a-time screens. */
export default function DevSessionPage() {
  const [mode, setMode] = useState<SessionScreenMode | 'tab'>('conflict');
  const lock = {
    sessionId: 'x',
    lastSeenAt: null,
    lastSeenAtMillis: Date.now(),
    createdAt: null,
    expiresAt: 0,
    deviceLabel: mode === 'tab' ? 'Chrome on Mac' : 'Safari on iPhone',
    deviceKind: mode === 'tab' ? 'desktop' : 'phone',
    deviceId: mode === 'tab' ? getDeviceId() : 'other',
  } satisfies SessionLockDoc;
  return (
    <div>
      <div className="fixed left-2 top-2 z-10 flex gap-1 text-xs">
        {(['conflict', 'replaced', 'tab', 'error'] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} className="rounded border px-2 py-1">
            {m}
          </button>
        ))}
      </div>
      <SessionScreen mode={mode === 'tab' ? 'replaced' : mode} lock={lock} onUseHere={() => undefined} onSignOut={() => undefined} />
    </div>
  );
}
