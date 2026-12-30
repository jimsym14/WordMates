'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Home, LoaderCircle, RotateCcw } from 'lucide-react';

import { socialPost } from '@/lib/social-client';
import { cn } from '@/lib/utils';

export function ResultActions({ id, rematchId, label, tone, word, disabled }: {
  id: string;
  rematchId?: string | null;
  label: string;
  tone: string;
  word?: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [opening, navigate] = useTransition();
  const [error, setError] = useState('');
  const pending = creating || opening;

  async function replay() {
    setError('');
    setCreating(true);
    try {
      const next = rematchId || (await socialPost<{ id: string }>(`/api/play/${id}`, {
        action: 'rematch', wordForThem: word,
      })).id;
      if (!next) throw new Error('Couldn’t open the next round. Please try again.');
      navigate(() => router.push(`/play/${next}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t start a new round. Please try again.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-2 pr-1">
      <div className="flex items-stretch gap-3">
        <button type="button" aria-label="Front page" title="Front page" disabled={pending}
          onClick={() => router.push('/')} className="btn-press min-h-12 shrink-0 bg-card px-3 text-ink [--press:3px]">
          <Home className="h-5 w-5" /><span className="hidden sm:inline">Front page</span>
        </button>
        <button type="button" disabled={pending || (!rematchId && disabled)} aria-busy={pending}
          onClick={replay} className={cn('btn-press min-h-12 min-w-0 flex-1 px-2 py-2 leading-tight [--press:4px]', tone)}>
          {pending ? <LoaderCircle className="h-5 w-5 motion-safe:animate-spin" /> : <RotateCcw className="h-5 w-5 shrink-0" />}
          {pending ? 'Opening…' : rematchId ? 'Open rematch' : label}
        </button>
      </div>
      {error && <p role="alert" className="rounded-lg border border-tomato bg-tomato/10 p-2 text-sm font-bold text-ink">{error}</p>}
    </div>
  );
}
