'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, MapPin, Star, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import {
  ATLAS_CAPITAL_BONUS,
  countryFocusView,
  regionFocusView,
  type AtlasCapitalRoundLog,
  type AtlasInputMode,
  type AtlasMode,
  type AtlasRegionFilter,
  type AtlasSpotRoundLog,
} from '@/lib/play/atlas';
import type { CountryEntry } from '@/lib/play/geo';
import { cn } from '@/lib/utils';

import { CartoonyGlobe, type GlobeArc, type GlobeCapitalStar, type GlobeHighlight, type GlobePin } from './cartoony-globe';

function elapsedSince(start: number): number {
  return Math.max(200, start > 0 ? Date.now() - start : 200);
}

export function AtlasArena({
  mode,
  inputMode = 'choices',
  region = 'World',
  country,
  choices = [],
  roundIndex,
  totalRounds,
  score,
  streak = 0,
  busy = false,
  spotResult = null,
  capitalResult = null,
  onLockSpot,
  onAnswerCapital,
  onNext,
  nextLabel = 'Next round',
  topSlot,
}: {
  mode: AtlasMode;
  inputMode?: AtlasInputMode;
  region?: AtlasRegionFilter;
  country: CountryEntry;
  choices?: string[];
  roundIndex: number;
  totalRounds: number | null;
  score: number;
  streak?: number;
  busy?: boolean;
  spotResult?: AtlasSpotRoundLog | null;
  capitalResult?: AtlasCapitalRoundLog | null;
  onLockSpot?: (lat: number, lon: number) => void;
  onAnswerCapital?: (guess: string, elapsedMs: number) => void;
  onNext?: () => void;
  nextLabel?: string;
  topSlot?: React.ReactNode;
}) {
  const { playSound, triggerHaptic } = useSound();
  const [pin, setPin] = useState<{ lat: number; lon: number } | null>(null);
  const [typed, setTyped] = useState('');
  const startedAtRef = useRef(0);

  useEffect(() => {
    startedAtRef.current = Date.now();
    const raf = window.requestAnimationFrame(() => {
      setPin(null);
      setTyped('');
    });
    return () => window.cancelAnimationFrame(raf);
  }, [country.code, roundIndex, mode]);

  const done = mode === 'spot' ? Boolean(spotResult) : Boolean(capitalResult);
  const displayCapital = country.commonCapital ?? country.capital;

  const focus = useMemo(() => {
    if (mode === 'capitals') {
      return countryFocusView(country.code);
    }
    if (spotResult) {
      return countryFocusView(country.code);
    }
    return regionFocusView(region);
  }, [mode, country.code, spotResult, region]);

  const highlight: GlobeHighlight | null = useMemo(() => {
    if (mode === 'capitals') {
      return {
        code: country.code,
        fill: capitalResult ? (capitalResult.correct ? 'kelly' : 'tomato') : 'sun',
      };
    }
    if (spotResult) {
      return {
        code: country.code,
        fill: spotResult.inside ? 'kelly' : 'tomato',
      };
    }
    return null;
  }, [mode, country.code, capitalResult, spotResult]);

  const pins: GlobePin[] = useMemo(() => {
    if (mode !== 'spot') return [];
    if (spotResult) {
      return [
        {
          lat: spotResult.pinLat,
          lon: spotResult.pinLon,
          color: spotResult.inside ? 'kelly' : 'tomato',
          label: spotResult.inside ? (spotResult.capitalHit ? '★ Capital!' : 'On target!') : `${spotResult.borderKm.toLocaleString()} km`,
        },
      ];
    }
    return pin ? [{ lat: pin.lat, lon: pin.lon, color: 'tomato', label: 'Your pin' }] : [];
  }, [mode, spotResult, pin]);

  const capitalStar: GlobeCapitalStar | null = useMemo(() => {
    if (!done) return null;
    return {
      lat: country.capitalLat ?? country.lat,
      lon: country.capitalLon ?? country.lon,
      name: displayCapital,
      pulse: Boolean(spotResult?.capitalHit || capitalResult?.correct),
    };
  }, [done, country.capitalLat, country.capitalLon, country.lat, country.lon, displayCapital, spotResult?.capitalHit, capitalResult?.correct]);

  const arcs: GlobeArc[] = useMemo(() => {
    if (mode !== 'spot' || !spotResult || spotResult.inside) return [];
    return [
      {
        fromLat: spotResult.pinLat,
        fromLon: spotResult.pinLon,
        toLat: country.capitalLat ?? country.lat,
        toLon: country.capitalLon ?? country.lon,
        color: 'tomato',
      },
    ];
  }, [mode, spotResult, country.capitalLat, country.capitalLon, country.lat, country.lon]);

  const handlePick = (lat: number, lon: number) => {
    if (mode !== 'spot' || done || busy) return;
    playSound('pop_tap');
    triggerHaptic('light');
    setPin({ lat, lon });
  };

  const lockPin = () => {
    if (!pin || busy || done || !onLockSpot) return;
    playSound('click_pallo');
    onLockSpot(pin.lat, pin.lon);
  };

  const submitCapital = (raw: string) => {
    const clean = raw.trim();
    if (!clean || busy || done || !onAnswerCapital) return;
    playSound('click_pallo');
    onAnswerCapital(clean, elapsedSince(startedAtRef.current));
  };

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-lg flex-col gap-2 pb-1">
      {topSlot && <div className="shrink-0">{topSlot}</div>}

      {/* Top status bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-0.5">
          <span className="numeral font-black">
            {totalRounds ? `${roundIndex + 1}/${totalRounds}` : `#${roundIndex + 1}`}
          </span>
          {streak >= 2 && <span className="text-tomato-text">· {streak} streak</span>}
        </span>

        {mode === 'spot' && (
          <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun px-2.5 py-0.5 text-[0.68rem] font-black text-on-sun shadow-[1.5px_1.5px_0_var(--shadow-ink)]">
            <Star className="h-3 w-3 fill-current" />
            Capital = +{ATLAS_CAPITAL_BONUS}
          </span>
        )}

        <span className="numeral rounded-full border-[1.5px] border-ink bg-ink px-2.5 py-0.5 text-paper">
          {score.toLocaleString()} pts
        </span>
      </div>

      {/* Prompt Header */}
      <div className="sheet-flat shrink-0 rounded-2xl border-2 border-ink bg-card px-3.5 py-2 text-center shadow-print-sm">
        <p className="kicker text-[0.64rem]">
          {mode === 'spot' ? 'Spin & drop a pin on' : 'Name the capital of'}
        </p>
        <p className="mt-0.5 font-display text-xl font-black leading-tight sm:text-2xl">
          {country.name}
        </p>
        {mode === 'spot' && !done && (
          <p className="mt-0.5 text-[0.68rem] font-bold text-ink-soft">
            {pin ? 'Drag to adjust or tap Lock Pin' : 'Drag to spin · scroll/pinch to zoom · tap to drop pin'}
          </p>
        )}
      </div>

      {/* Plain 2-color cartoony globe — flexes cleanly to fill remaining height with zero scroll */}
      <div className="relative min-h-0 w-full flex-1">
        <CartoonyGlobe
          pins={pins}
          capitalStar={capitalStar}
          highlight={highlight}
          arcs={arcs}
          focus={focus}
          interactive
          onPick={mode === 'spot' && !done ? handlePick : undefined}
        />
      </div>

      {/* Action / Answer Controls */}
      <div className="shrink-0">
      {mode === 'spot' ? (
        done && spotResult ? (
          <div className="sheet-flat flex items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-card p-3.5 shadow-print-sm">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {spotResult.inside ? (
                  <span className="inline-flex items-center gap-1 font-display text-lg font-black text-kelly-text">
                    <Check className="h-5 w-5" strokeWidth={3} />
                    On target! +{spotResult.basePoints}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-display text-lg font-black text-tomato-text">
                    {spotResult.borderKm.toLocaleString()} km away · +{spotResult.basePoints}
                  </span>
                )}
                {spotResult.capitalHit && (
                  <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun px-2 py-0.5 text-[0.68rem] font-black text-on-sun">
                    <Star className="h-3 w-3 fill-current" /> Capital +{spotResult.capitalBonus}!
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs font-bold text-ink-soft">
                Capital: <span className="text-ink">{displayCapital}</span> ({spotResult.capitalKm.toLocaleString()} km from pin)
              </p>
            </div>
            {onNext && (
              <button
                type="button"
                onClick={onNext}
                className="btn-press h-11 shrink-0 bg-kelly px-4 text-sm text-on-kelly [--press:3px]"
              >
                {nextLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={!pin || busy}
            onClick={lockPin}
            className={cn(
              'btn-press h-12 w-full text-base font-black [--press:4px]',
              pin ? 'bg-cobalt text-on-cobalt' : 'bg-card text-ink-soft disabled:opacity-80'
            )}
          >
            <MapPin className="h-5 w-5" />
            {busy ? 'Scoring…' : pin ? 'Lock Pin' : 'Tap the globe to drop a pin'}
          </button>
        )
      ) : done && capitalResult ? (
        <div className="sheet-flat flex items-center justify-between gap-3 rounded-2xl border-2 border-ink bg-card p-3.5 shadow-print-sm">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-1.5 font-display text-lg font-black">
              {capitalResult.correct ? (
                <span className="inline-flex items-center gap-1 text-kelly-text">
                  <Check className="h-5 w-5" strokeWidth={3} /> +{capitalResult.points}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-tomato-text">
                  <X className="h-5 w-5" strokeWidth={3} /> Missed
                </span>
              )}
              <span className="text-ink [overflow-wrap:anywhere]">{displayCapital}</span>
            </p>
            <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-ink-soft">{country.fact}</p>
          </div>
          {onNext && (
            <button
              type="button"
              onClick={onNext}
              className="btn-press h-11 shrink-0 bg-kelly px-4 text-sm text-on-kelly [--press:3px]"
            >
              {nextLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      ) : inputMode === 'choices' ? (
        <div className="grid grid-cols-2 gap-2.5">
          {choices.map((city) => (
            <button
              key={city}
              type="button"
              disabled={busy}
              onClick={() => submitCapital(city)}
              className="btn-press min-h-12 min-w-0 bg-card px-2 py-2 text-sm font-black text-ink [--press:3px] hover:bg-sun hover:text-on-sun disabled:opacity-50"
            >
              <span className="leading-tight [overflow-wrap:anywhere]">{city}</span>
            </button>
          ))}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitCapital(typed);
          }}
          className="flex gap-2"
        >
          <input
            value={typed}
            disabled={busy}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type the capital city…"
            className="h-12 min-w-0 flex-1 rounded-xl border-2 border-ink bg-card px-3.5 text-base font-bold outline-none placeholder:font-normal placeholder:text-ink-soft focus-visible:border-cobalt"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={busy || !typed.trim()}
            className="btn-press h-12 shrink-0 bg-cobalt px-5 text-sm text-on-cobalt [--press:3px]"
          >
            Check
          </button>
        </form>
      )}
      </div>
    </div>
  );
}
