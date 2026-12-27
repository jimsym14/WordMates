'use client';

import { useCallback, useRef } from 'react';
import { ArrowLeftRight } from 'lucide-react';

import { cn } from '@/lib/utils';

const CX = 160;
const CY = 168;
const R = 124;

function polar(val: number, radius = R) {
  const clamped = Math.max(0, Math.min(100, val));
  const theta = Math.PI * (1 - clamped / 100);
  return {
    x: CX + radius * Math.cos(theta),
    y: CY - radius * Math.sin(theta),
  };
}

function wedgePath(fromVal: number, toVal: number, radius = R) {
  const a = polar(Math.max(0, fromVal), radius);
  const b = polar(Math.min(100, toVal), radius);
  return `M ${CX} ${CY} L ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${radius} ${radius} 0 0 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)} Z`;
}

export interface WavelengthPin {
  uid: string;
  label: string;
  value: number;
  points?: number;
  isMe?: boolean;
}

/**
 * Tactile 180° Riso press dial for Dial In (Wavelength Spectrum).
 * All fills and strokes flow strictly through semantic CSS variables so every
 * theme keeps its exact character, dark mode readability, and crisp contrast.
 */
export function WavelengthDial({
  leftLabel,
  rightLabel,
  value = 50,
  onChange,
  interactive = false,
  target = null,
  showTarget = false,
  showNeedle,
  pins = [],
  className,
}: {
  leftLabel: string;
  rightLabel: string;
  value?: number;
  onChange?: (val: number) => void;
  interactive?: boolean;
  target?: number | null;
  showTarget?: boolean;
  showNeedle?: boolean;
  pins?: WavelengthPin[];
  className?: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (!interactive || !onChange || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const sx = ((clientX - rect.left) / rect.width) * 320;
      const sy = ((clientY - rect.top) / rect.height) * 194;
      const dx = sx - CX;
      const dy = sy - CY;
      // Snap cleanly to 0 or 100 below the baseline so drags never flip across sides.
      if (dy >= 0) {
        onChange(dx < 0 ? 0 : 100);
        return;
      }
      const angle = Math.atan2(-dy, dx);
      const next = Math.max(0, Math.min(100, Math.round((1 - angle / Math.PI) * 100)));
      onChange(next);
    },
    [interactive, onChange],
  );

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (!interactive || !onChange) return;
    const step = e.shiftKey ? 5 : 1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(Math.max(0, value - step));
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(Math.min(100, value + step));
    }
  };

  const needleTip = polar(value, R - 4);
  const hasWedge = showTarget && target !== null && Number.isFinite(target);

  return (
    <div className={cn('space-y-2.5', className)}>
      <div className="relative mx-auto w-full max-w-[23rem]">
        <svg
          ref={svgRef}
          viewBox="0 0 320 194"
          className={cn(
            'block w-full select-none',
            interactive ? 'cursor-pointer touch-none outline-none focus-visible:ring-2 focus-visible:ring-cobalt rounded-xl' : '',
          )}
          role={interactive ? 'slider' : 'img'}
          tabIndex={interactive ? 0 : undefined}
          aria-label={`Spectrum dial between ${leftLabel} and ${rightLabel}`}
          aria-valuemin={interactive ? 0 : undefined}
          aria-valuemax={interactive ? 100 : undefined}
          aria-valuenow={interactive ? value : undefined}
          onKeyDown={handleKeyDown}
          onPointerDown={(e) => {
            if (!interactive) return;
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!interactive || !draggingRef.current) return;
            updateFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (!draggingRef.current) return;
            draggingRef.current = false;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              /* noop */
            }
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        >
          <defs>
            <pattern id="wm-wl-shutter" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="10" height="10" fill="hsl(var(--paper-sunk))" />
              <line x1="0" y1="0" x2="0" y2="10" stroke="hsl(var(--line) / 0.16)" strokeWidth="4" />
            </pattern>
          </defs>

          {/* Outer semicircle rim */}
          <path
            d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY} Z`}
            fill={hasWedge ? 'hsl(var(--paper-raised))' : 'url(#wm-wl-shutter)'}
            stroke="hsl(var(--line))"
            strokeWidth="3.5"
          />

          {/* Subtle tick marks along the outer rim */}
          {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((t) => {
            const p1 = polar(t, R - 10);
            const p2 = polar(t, R);
            return (
              <line
                key={t}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="hsl(var(--line) / 0.35)"
                strokeWidth={t % 25 === 0 ? 2.5 : 1.5}
              />
            );
          })}

          {/* Revealed scoring wedges: ±16 (+2 sun), ±10 (+3 cobalt), ±4 (+4 kelly) */}
          {hasWedge && target !== null && (
            <g>
              <path d={wedgePath(target - 16, target + 16, R - 2)} fill="hsl(var(--sun))" stroke="hsl(var(--line))" strokeWidth="1" />
              <path d={wedgePath(target - 10, target + 10, R - 2)} fill="hsl(var(--cobalt))" stroke="hsl(var(--line))" strokeWidth="1" />
              <path d={wedgePath(target - 4, target + 4, R - 2)} fill="hsl(var(--kelly))" stroke="hsl(var(--line))" strokeWidth="1.25" />
            </g>
          )}

          {/* Baseline rule */}
          <line x1={CX - R - 8} y1={CY} x2={CX + R + 8} y2={CY} stroke="hsl(var(--line))" strokeWidth="3.5" strokeLinecap="round" />

          {/* Guesser pins around outer arc on Reveal */}
          {pins.map((pin) => {
            const pos = polar(pin.value, R + 12);
            const rimPos = polar(pin.value, R - 2);
            return (
              <g key={pin.uid}>
                <line
                  x1={rimPos.x}
                  y1={rimPos.y}
                  x2={pos.x}
                  y2={pos.y}
                  stroke={pin.isMe ? 'hsl(var(--tomato))' : 'hsl(var(--ink))'}
                  strokeWidth={pin.isMe ? 3 : 2}
                />
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={pin.isMe ? 8 : 6.5}
                  fill={pin.points && pin.points >= 4 ? 'hsl(var(--kelly))' : pin.points && pin.points >= 2 ? 'hsl(var(--cobalt))' : 'hsl(var(--tomato))'}
                  stroke="hsl(var(--line))"
                  strokeWidth="2"
                />
                <title>{`${pin.label}: ${pin.value}${typeof pin.points === 'number' ? ` (+${pin.points})` : ''}`}</title>
              </g>
            );
          })}

          {/* Primary needle (hidden only when completely un-interactive shutter with no needle requested) */}
          {(showNeedle ?? (interactive || pins.length === 0)) && (
            <g className="transition-transform duration-150">
              <line
                x1={CX}
                y1={CY}
                x2={needleTip.x}
                y2={needleTip.y}
                stroke="hsl(var(--tomato))"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <circle cx={needleTip.x} cy={needleTip.y} r="7" fill="hsl(var(--tomato))" stroke="hsl(var(--line))" strokeWidth="2.5" />
            </g>
          )}

          {/* Center hub */}
          <circle cx={CX} cy={CY} r="14" fill="hsl(var(--ink))" stroke="hsl(var(--paper-raised))" strokeWidth="3" />
          <text
            x={CX}
            y={CY + 4}
            textAnchor="middle"
            className="font-display text-[9px] font-black"
            fill="hsl(var(--on-ink))"
          >
            {hasWedge && target !== null ? target : interactive ? value : '?'}
          </text>
        </svg>

        {hasWedge && (
          <div className="mt-1 flex items-center justify-center gap-2 text-[0.65rem] font-extrabold">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm border border-ink bg-kelly" /> +4 (±4)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm border border-ink bg-cobalt" /> +3 (±10)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm border border-ink bg-sun" /> +2 (±16)
            </span>
          </div>
        )}
      </div>

      {/* Spectrum Pole Plate */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <div className="game-panel bg-cobalt/15 px-3 py-2 text-left">
          <p className="text-[0.62rem] font-black uppercase text-cobalt">0 ←</p>
          <p className="font-display text-xs font-extrabold leading-tight text-ink sm:text-sm">{leftLabel}</p>
        </div>
        <ArrowLeftRight className="h-4 w-4 text-ink-soft" aria-hidden />
        <div className="game-panel bg-pink/15 px-3 py-2 text-right">
          <p className="text-[0.62rem] font-black uppercase text-pink">→ 100</p>
          <p className="font-display text-xs font-extrabold leading-tight text-ink sm:text-sm">{rightLabel}</p>
        </div>
      </div>
    </div>
  );
}
