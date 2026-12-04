'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Circle,
  Eraser,
  Loader2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  Scissors,
  Sparkles,
  Square,
  Undo2,
  Wand2,
} from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Slider } from '@/components/ui/slider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { compressLoadedStickerImage, type CompressedSticker } from '@/lib/sticker-image';
import { cn } from '@/lib/utils';

type CutShape = 'full' | 'rounded' | 'circle';
type ToolMode = 'move' | 'wand';

const WORK_SIZE = 320;
const VIEW_SIZE = 248;

type SeedPoint = {
  /** Normalized coordinates (0..1) inside the WORK_SIZE canvas */
  nx: number;
  ny: number;
};

/**
 * Fast, 100% client-side edge/seed flood-fill background remover with soft
 * anti-aliased fringe feathering. Works offline on phones with zero ML downloads.
 */
function applyBackgroundRemoval(
  ctx: CanvasRenderingContext2D,
  size: number,
  options: {
    autoCorners: boolean;
    seeds: SeedPoint[];
    tolerance: number; // 8..95
  }
) {
  if (!options.autoCorners && options.seeds.length === 0) return;

  const imgData = ctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  const total = size * size;
  const removed = new Uint8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);

  // Perceptual squared distance threshold
  const hardDistSq = options.tolerance * options.tolerance * 3.1;
  const softDistSq = (options.tolerance + 16) * (options.tolerance + 16) * 3.1;

  const floodFrom = (sx: number, sy: number) => {
    const startIdx = sy * size + sx;
    if (removed[startIdx]) return;
    const baseOff = startIdx * 4;
    if (data[baseOff + 3] < 16) return;

    const r0 = data[baseOff];
    const g0 = data[baseOff + 1];
    const b0 = data[baseOff + 2];

    visited.fill(0);
    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;
    visited[startIdx] = 1;

    while (head < tail) {
      const idx = queue[head++];
      const off = idx * 4;
      const a = data[off + 3];
      if (a < 16) {
        removed[idx] = 255;
      } else {
        const dr = data[off] - r0;
        const dg = data[off + 1] - g0;
        const db = data[off + 2] - b0;
        // Weighted perceptual RGB distance
        const distSq = dr * dr * 0.9 + dg * dg * 1.15 + db * db * 0.95;
        if (distSq > hardDistSq) {
          if (distSq < softDistSq) {
            const t = (distSq - hardDistSq) / Math.max(1, softDistSq - hardDistSq);
            const fade = Math.round((1 - t) * 200);
            if (fade > removed[idx]) removed[idx] = fade;
          }
          continue;
        }
        removed[idx] = 255;
      }

      const x = idx % size;
      const y = (idx - x) / size;
      if (x > 0) {
        const n = idx - 1;
        if (!visited[n]) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (x < size - 1) {
        const n = idx + 1;
        if (!visited[n]) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (y > 0) {
        const n = idx - size;
        if (!visited[n]) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
      if (y < size - 1) {
        const n = idx + size;
        if (!visited[n]) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
    }
  };

  if (options.autoCorners) {
    const edgePoints: [number, number][] = [
      [1, 1],
      [size - 2, 1],
      [1, size - 2],
      [size - 2, size - 2],
      [Math.floor(size / 2), 1],
      [Math.floor(size / 2), size - 2],
      [1, Math.floor(size / 2)],
      [size - 2, Math.floor(size / 2)],
    ];
    for (const [x, y] of edgePoints) floodFrom(x, y);
  }

  for (const seed of options.seeds) {
    const sx = Math.max(0, Math.min(size - 1, Math.round(seed.nx * (size - 1))));
    const sy = Math.max(0, Math.min(size - 1, Math.round(seed.ny * (size - 1))));
    floodFrom(sx, sy);
  }

  for (let i = 0; i < total; i++) {
    const r = removed[i];
    if (r === 0) continue;
    const off = i * 4;
    if (r >= 255) {
      data[off + 3] = 0;
    } else {
      data[off + 3] = Math.round((data[off + 3] * (255 - r)) / 255);
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Draws a crisp white die-cut vinyl sticker outline around the opaque silhouette
 * using multi-angle shadow stamping on an offscreen canvas.
 */
function applyDieCutOutline(sourceCanvas: HTMLCanvasElement, thickness = 7): HTMLCanvasElement {
  const size = sourceCanvas.width;
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const ctx = out.getContext('2d')!;

  // Silhouette mask filled with crisp sticker-paper white
  const mask = document.createElement('canvas');
  mask.width = size;
  mask.height = size;
  const mctx = mask.getContext('2d')!;
  mctx.drawImage(sourceCanvas, 0, 0);
  mctx.globalCompositeOperation = 'source-in';
  mctx.fillStyle = '#FBF9F3';
  mctx.fillRect(0, 0, size, size);

  // Stamp ring around silhouette
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const dx = Math.cos(angle) * thickness;
    const dy = Math.sin(angle) * thickness;
    ctx.drawImage(mask, dx, dy);
  }
  ctx.drawImage(sourceCanvas, 0, 0);
  return out;
}

/**
 * Sticker Cutter Studio: cut any photo into a die-cut chat sticker with
 * pan/zoom, shape mask, instant background removal (auto + tap-to-erase wand),
 * and a crisp vinyl die-cut outline.
 */
export function StickerCutterModal({
  file,
  onClose,
  onComplete,
  actionLabel = 'Save sticker',
}: {
  file: File | null;
  onClose: () => void;
  onComplete: (compressed: CompressedSticker) => Promise<void> | void;
  actionLabel?: string;
}) {
  const { playSound } = useSound();
  const { toast } = useToast();

  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [shape, setShape] = useState<CutShape>('full');
  const [tool, setTool] = useState<ToolMode>('move');
  const [autoRemoveBg, setAutoRemoveBg] = useState(false);
  const [tolerance, setTolerance] = useState(34);
  const [seeds, setSeeds] = useState<SeedPoint[]>([]);
  const [dieCutBorder, setDieCutBorder] = useState(true);
  const [saving, setSaving] = useState(false);

  const previewRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => {
    if (!file) {
      setImg(null);
      return;
    }
    const url = URL.createObjectURL(file);
    const loaded = new Image();
    loaded.onload = () => {
      setImg(loaded);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setShape('full');
      setTool('move');
      setAutoRemoveBg(false);
      setTolerance(34);
      setSeeds([]);
      setDieCutBorder(true);
      playSound('pop_tap');
    };
    loaded.onerror = () => {
      toast({ variant: 'destructive', title: 'Could not open that image' });
      onClose();
    };
    loaded.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file, onClose, playSound, toast]);

  const renderWorkingCanvas = useCallback((): HTMLCanvasElement | null => {
    if (!img) return null;
    const work = document.createElement('canvas');
    work.width = WORK_SIZE;
    work.height = WORK_SIZE;
    const ctx = work.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    const pad = dieCutBorder ? 12 : 0;
    const inner = WORK_SIZE - pad * 2;
    const fitScale = (inner / Math.max(img.naturalWidth, img.naturalHeight)) * zoom;
    const drawW = img.naturalWidth * fitScale;
    const drawH = img.naturalHeight * fitScale;
    const ratio = WORK_SIZE / VIEW_SIZE;

    ctx.save();
    if (shape === 'circle') {
      ctx.beginPath();
      ctx.arc(WORK_SIZE / 2, WORK_SIZE / 2, inner / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
    } else if (shape === 'rounded') {
      const r = 44;
      const x0 = pad;
      const y0 = pad;
      ctx.beginPath();
      ctx.roundRect(x0, y0, inner, inner, r);
      ctx.closePath();
      ctx.clip();
    } else if (pad > 0) {
      ctx.beginPath();
      ctx.rect(pad, pad, inner, inner);
      ctx.closePath();
      ctx.clip();
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      WORK_SIZE / 2 - drawW / 2 + pan.x * ratio,
      WORK_SIZE / 2 - drawH / 2 + pan.y * ratio,
      drawW,
      drawH
    );
    ctx.restore();

    if (autoRemoveBg || seeds.length > 0) {
      applyBackgroundRemoval(ctx, WORK_SIZE, {
        autoCorners: autoRemoveBg,
        seeds,
        tolerance,
      });
    }

    return dieCutBorder ? applyDieCutOutline(work, 7) : work;
  }, [autoRemoveBg, dieCutBorder, img, pan.x, pan.y, seeds, shape, tolerance, zoom]);

  // Redraw preview live whenever parameters change
  useEffect(() => {
    const outCanvas = previewRef.current;
    if (!outCanvas || !img) return;
    const rendered = renderWorkingCanvas();
    if (!rendered) return;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, WORK_SIZE, WORK_SIZE);
    ctx.drawImage(rendered, 0, 0);
  }, [img, renderWorkingCanvas]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!img) return;
    if (tool === 'wand') {
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      setSeeds((prev) => [...prev, { nx, ny }]);
      playSound('pop_tap');
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d) return;
    setPan({
      x: Math.max(-160, Math.min(160, d.px + e.clientX - d.x)),
      y: Math.max(-160, Math.min(160, d.py + e.clientY - d.y)),
    });
  };

  const handleCanvasPointerUp = () => {
    dragRef.current = null;
  };

  const handleSave = async () => {
    const finalCanvas = renderWorkingCanvas();
    if (!finalCanvas) return;
    setSaving(true);
    try {
      const pngUrl = finalCanvas.toDataURL('image/png');
      const finalImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Could not encode sticker'));
        el.src = pngUrl;
      });
      const compressed = compressLoadedStickerImage(finalImg);
      await onComplete(compressed);
      onClose();
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not finish sticker',
        description: err instanceof Error ? err.message : 'Try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const hasBgRemoval = autoRemoveBg || seeds.length > 0;

  return (
    <Dialog open={Boolean(file)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-md flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b-2 border-ink bg-sun/25 px-5 py-3.5 text-left">
          <DialogTitle className="flex items-center gap-2 font-display text-xl font-extrabold">
            <Scissors className="h-5 w-5 text-pink" />
            Cut into a sticker
          </DialogTitle>
          <DialogDescription className="text-xs font-medium text-ink-soft">
            Frame your cutout, strip the background, and add a crisp die-cut edge.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3.5 overflow-y-auto px-5 py-4">
          {/* Interactive checkerboard sticker stage */}
          <div className="flex flex-col items-center gap-2">
            <div
              className="relative overflow-hidden rounded-2xl border-2 border-ink shadow-print-sm"
              style={{
                width: VIEW_SIZE,
                height: VIEW_SIZE,
                backgroundImage:
                  'linear-gradient(45deg, hsl(var(--ink) / 0.08) 25%, transparent 25%), linear-gradient(-45deg, hsl(var(--ink) / 0.08) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, hsl(var(--ink) / 0.08) 75%), linear-gradient(-45deg, transparent 75%, hsl(var(--ink) / 0.08) 75%)',
                backgroundSize: '16px 16px',
                backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                backgroundColor: 'hsl(var(--card))',
              }}
            >
              <canvas
                ref={previewRef}
                width={WORK_SIZE}
                height={WORK_SIZE}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                onWheel={(e) => {
                  e.preventDefault();
                  setZoom((z) => Math.max(0.6, Math.min(3.2, z - e.deltaY * 0.002)));
                }}
                className={cn(
                  'h-full w-full touch-none select-none',
                  tool === 'wand' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
                )}
              />
              {!img && (
                <div className="absolute inset-0 grid place-items-center bg-paper/70">
                  <Loader2 className="h-6 w-6 animate-spin text-ink-soft" />
                </div>
              )}
            </div>

            <p className="text-[0.72rem] font-semibold text-ink-soft">
              {tool === 'wand'
                ? 'Tap any background area to erase it'
                : 'Drag to position · zoom below to frame'}
            </p>
          </div>

          {/* Tool mode & Shape row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border-2 border-ink bg-card p-0.5" role="radiogroup" aria-label="Canvas tool">
              <button
                type="button"
                role="radio"
                aria-checked={tool === 'move'}
                onClick={() => {
                  setTool('move');
                  playSound('click_pallo');
                }}
                className={cn(
                  'inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-bold transition-colors',
                  tool === 'move' ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
                )}
              >
                <Move className="h-3.5 w-3.5" /> Move
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={tool === 'wand'}
                onClick={() => {
                  setTool('wand');
                  playSound('click_pallo');
                }}
                className={cn(
                  'inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-bold transition-colors',
                  tool === 'wand' ? 'bg-pink text-on-pink' : 'text-ink-soft hover:text-ink'
                )}
              >
                <Eraser className="h-3.5 w-3.5" /> Tap erase
              </button>
            </div>

            <div className="inline-flex rounded-lg border-2 border-ink bg-card p-0.5" role="radiogroup" aria-label="Cutout shape">
              {(
                [
                  ['full', 'Free', Scissors],
                  ['rounded', 'Box', Square],
                  ['circle', 'Round', Circle],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={shape === id}
                  onClick={() => {
                    setShape(id);
                    playSound('click_pallo');
                  }}
                  className={cn(
                    'inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-bold transition-colors',
                    shape === id ? 'bg-cobalt text-on-cobalt' : 'text-ink-soft hover:text-ink'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden min-[380px]:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Zoom slider */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}
              className="btn-press h-8 w-8 shrink-0 bg-card px-0 [--press:2px]"
              aria-label="Zoom out"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <Slider
              value={[zoom]}
              min={0.6}
              max={3.2}
              step={0.02}
              onValueChange={([v]) => setZoom(v)}
              aria-label="Zoom"
              className="flex-1"
            />
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3.2, z + 0.2))}
              className="btn-press h-8 w-8 shrink-0 bg-card px-0 [--press:2px]"
              aria-label="Zoom in"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Background removal & die-cut outline panel */}
          <div className="space-y-2.5 rounded-xl border-2 border-ink bg-paper p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAutoRemoveBg((v) => !v);
                  playSound('pop_tap');
                }}
                aria-pressed={autoRemoveBg}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full border-2 border-ink px-3 text-xs font-bold transition-colors',
                  autoRemoveBg
                    ? 'bg-pink text-on-pink shadow-print-sm'
                    : 'bg-card text-ink hover:bg-ink/[0.05]'
                )}
              >
                <Wand2 className="h-3.5 w-3.5" />
                {autoRemoveBg ? 'Background removed' : 'Remove background'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setDieCutBorder((v) => !v);
                  playSound('click_pallo');
                }}
                aria-pressed={dieCutBorder}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full border-2 border-ink px-3 text-xs font-bold transition-colors',
                  dieCutBorder
                    ? 'bg-sun text-on-sun shadow-print-sm'
                    : 'bg-card text-ink hover:bg-ink/[0.05]'
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Sticker edge
              </button>

              {seeds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSeeds((prev) => prev.slice(0, -1));
                    playSound('tap');
                  }}
                  className="ml-auto inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] border-ink/40 bg-card px-2.5 text-xs font-bold text-ink hover:border-ink"
                  aria-label="Undo last background tap"
                >
                  <Undo2 className="h-3.5 w-3.5" /> Undo
                </button>
              )}

              {hasBgRemoval && (
                <button
                  type="button"
                  onClick={() => {
                    setAutoRemoveBg(false);
                    setSeeds([]);
                    playSound('tap');
                  }}
                  className={cn(
                    'inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] border-ink/40 bg-card px-2.5 text-xs font-bold text-ink hover:border-ink',
                    seeds.length === 0 && 'ml-auto'
                  )}
                  aria-label="Restore background"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              )}
            </div>

            {hasBgRemoval && (
              <div className="flex items-center gap-3 pt-0.5">
                <span className="shrink-0 text-xs font-bold text-ink-soft">Sensitivity</span>
                <Slider
                  value={[tolerance]}
                  min={8}
                  max={92}
                  step={1}
                  onValueChange={([v]) => setTolerance(v)}
                  aria-label="Background removal sensitivity"
                  className="flex-1"
                />
                <span className="numeral w-7 text-right text-xs font-bold text-ink-soft">
                  {tolerance}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2 border-t-2 border-ink bg-paper-raised px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-press h-11 bg-card text-sm [--press:3px]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!img || saving}
            onClick={() => void handleSave()}
            className="btn-press h-11 bg-pink text-sm text-on-pink [--press:3px]"
          >
            {saving ? 'Cutting…' : actionLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
