'use client';

/** Dev-only bench: fire every effect in every mode. */

import { notFound } from 'next/navigation';
import { useState } from 'react';

import { useFx, type FxEffect } from '@/components/fx/fx-provider';
import { useSound, type FxMode, type TileMark } from '@/components/sound-provider';

const MODES: FxMode[] = ['solo', 'daily', 'coop', 'pvp', 'ranked', 'speed'];

export default function FxBench() {
  if (process.env.NODE_ENV === 'production') notFound();
  const fx = useFx();
  const { playCue } = useSound();
  const [mode, setMode] = useState<FxMode>('solo');
  const [heat, setHeat] = useState(0);

  const fire = (e: FxEffect) => void fx.fire(e);
  const reveal = (marks: TileMark[]) => playCue({ kind: 'reveal', marks, mode, intensity: mode === 'speed' ? heat : 0 });

  const btn = 'btn-press h-10 bg-card px-3 text-sm [--press:3px]';
  return (
    <div className="mx-auto max-w-xl space-y-5 p-4 pt-safe">
      <h1 className="masthead text-4xl">FX bench</h1>
      <div className="flex flex-wrap gap-2">
        {MODES.map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={`${btn} ${mode === m ? '!bg-ink !text-paper' : ''}`}>
            {m}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-3 text-sm font-semibold">
        Speed streak {heat}
        <input type="range" min={0} max={10} value={heat} onChange={(e) => setHeat(Number(e.target.value))} />
      </label>
      <section className="grid grid-cols-2 gap-2">
        <button type="button" className={btn} onClick={() => reveal(['correct', 'present', 'absent', 'correct', 'absent'])}>Reveal mixed</button>
        <button type="button" className={btn} onClick={() => reveal(['correct', 'correct', 'correct', 'correct', 'correct'])}>Reveal all green</button>
        <button type="button" className={btn} onClick={() => reveal(['absent', 'absent', 'present', 'absent', 'absent'])}>Reveal mostly grey</button>
        <button type="button" className={btn} onClick={() => playCue({ kind: 'invalid' })}>Invalid word</button>
        <button type="button" className={btn} onClick={() => fire({ kind: 'round', outcome: 'win', mode, title: `Round 2`, detail: '2–1', intensity: heat })}>Round win</button>
        <button type="button" className={btn} onClick={() => fire({ kind: 'round', outcome: 'loss', mode, title: 'Mia takes it', detail: '1–2' })}>Round loss</button>
        <button type="button" className={btn} onClick={() => fire({ kind: 'round', outcome: 'draw', mode, title: 'Draw', detail: '1–1' })}>Round draw</button>
        <button type="button" className={btn} onClick={() => fire({ kind: 'game', outcome: 'win', mode, title: 'You win', detail: '+14 Elo' })}>Game win</button>
        <button type="button" className={btn} onClick={() => fire({ kind: 'game', outcome: 'loss', mode, title: 'CRANE', detail: 'The word' })}>Game loss</button>
        <button type="button" className={btn} onClick={() => fire({ kind: 'game', outcome: 'draw', mode, title: 'Draw' })}>Game draw</button>
        <button type="button" className={btn} onClick={() => fire({ kind: 'opening', mode, title: mode === 'ranked' ? 'Ranked' : 'Best of 3', left: { name: 'jimsy', detail: '1284' }, right: { name: 'mia', detail: '1310' } })}>Opening</button>
        <button type="button" className={btn} onClick={() => fire({ kind: 'combo', level: heat, label: `×${heat + 1}` })}>Combo</button>
        <button type="button" className={btn} onClick={() => fire({ kind: 'reward', xp: 40, coins: 25, level: 4, unlocked: ['Typewriter keys'] })}>Reward</button>
        <button type="button" className={btn} onClick={() => playCue({ kind: 'secret' })}>Secret</button>
      </section>
    </div>
  );
}
