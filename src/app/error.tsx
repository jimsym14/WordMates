'use client';

import { useEffect } from 'react';
import { Home, RotateCcw } from 'lucide-react';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[WordMates] Unhandled route error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-paper px-5 py-10 text-ink">
      <div className="sheet board-paper w-full max-w-md rounded-2xl border-2 border-ink p-6 text-center shadow-print">
        <p className="kicker text-tomato">Press hiccup</p>
        <h1 className="mt-1 font-display text-3xl font-black leading-tight">
          Something tripped up
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          The page hit an unexpected error. Try reloading the screen or head back to the front page.
        </p>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-press h-11 flex-1 gap-2 bg-pink text-sm font-black text-on-pink [--press:3px]"
          >
            <RotateCcw className="h-4 w-4" />
            Try again
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.href = '/';
            }}
            className="btn-press h-11 flex-1 gap-2 bg-card text-sm font-black text-ink [--press:3px]"
          >
            <Home className="h-4 w-4" />
            Front page
          </button>
        </div>

        {(error?.message || error?.digest) && (
          <details className="mt-4 rounded-xl border border-ink/20 bg-paper/80 px-3 py-2 text-left text-xs text-ink-soft">
            <summary className="cursor-pointer font-bold text-ink">Technical details</summary>
            <p className="mt-1.5 break-words font-mono text-[0.7rem]">
              {error.message || 'Client-side exception'}
              {error.digest ? ` (digest: ${error.digest})` : ''}
            </p>
          </details>
        )}
      </div>
    </div>
  );
}
