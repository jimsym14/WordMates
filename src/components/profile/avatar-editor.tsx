'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Minus, Plus, Trash2 } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Slider } from '@/components/ui/slider';
import { ProfileFrame } from '@/components/profile-frame';
import { forgetLooks } from '@/components/cosmetics/use-looks';
import type { PatternColors } from '@/lib/rewards/palettes';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { socialPost } from '@/lib/social-client';
import { cn } from '@/lib/utils';

const OUT = 256; // saved picture size, px
const VIEW = 220; // crop circle on screen, px

/**
 * Profile picture: choose or drop an image, then pan and zoom it inside your
 * frame. Works with mouse, touch and keyboard (arrows pan, +/- zoom).
 * The saved picture is a 256px square, stored on your profile.
 */
export function AvatarEditor({
  name,
  frame,
  colors,
  src,
  size = 104,
  disabled,
  onSaved,
}: {
  name?: string | null;
  frame?: string;
  colors?: PatternColors | null;
  src?: string | null;
  size?: number;
  disabled?: boolean;
  onSaved?: (url: string | null) => void;
}) {
  const { toast } = useToast();
  const { playSound } = useSound();
  const { userId } = useFirebase();
  const inputRef = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [over, setOver] = useState(false);
  const [current, setCurrent] = useState<string | null>(src ?? null);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => setCurrent(src ?? null), [src]);

  const open = useCallback(
    (file: File | undefined | null) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        toast({ variant: 'destructive', title: 'Pick an image file', description: 'JPEG, PNG, WebP or HEIC.' });
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        toast({ variant: 'destructive', title: 'That file is over 15 MB' });
        return;
      }
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        setImg(im);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        playSound('pop_tap');
      };
      im.onerror = () => toast({ variant: 'destructive', title: 'Couldn’t read that image' });
      im.src = url;
    },
    [toast, playSound]
  );

  // Base scale: the image covers the circle at zoom 1.
  const base = img ? VIEW / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const scale = base * zoom;
  const clampPan = useCallback(
    (p: { x: number; y: number }) => {
      if (!img) return p;
      const mx = Math.max(0, (img.naturalWidth * scale - VIEW) / 2);
      const my = Math.max(0, (img.naturalHeight * scale - VIEW) / 2);
      return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) };
    },
    [img, scale]
  );
  useEffect(() => setPan((p) => clampPan(p)), [clampPan]);

  const save = async () => {
    if (!img) return;
    setSaving(true);
    try {
      const c = document.createElement('canvas');
      c.width = OUT;
      c.height = OUT;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      const k = OUT / VIEW;
      const w = img.naturalWidth * scale * k;
      const h = img.naturalHeight * scale * k;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, OUT, OUT);
      ctx.drawImage(img, OUT / 2 - w / 2 + pan.x * k, OUT / 2 - h / 2 + pan.y * k, w, h);
      let data = c.toDataURL('image/webp', 0.86);
      if (!data.startsWith('data:image/webp')) data = c.toDataURL('image/jpeg', 0.86);
      for (let q = 0.76; data.length > 90_000 && q > 0.3; q -= 0.12) data = c.toDataURL('image/jpeg', q);
      await socialPost('/api/profile/avatar', { image: data });
      setCurrent(data);
      if (userId) forgetLooks(userId);
      onSaved?.(data);
      setImg(null);
      playSound('success_green');
      toast({ title: 'Picture saved' });
    } catch (e) {
      toast({ variant: 'destructive', title: e instanceof Error ? e.message : 'Couldn’t save the picture' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      await socialPost('/api/profile/avatar', { image: null });
      setCurrent(null);
      if (userId) forgetLooks(userId);
      onSaved?.(null);
      toast({ title: 'Picture removed' });
    } catch (e) {
      toast({ variant: 'destructive', title: e instanceof Error ? e.message : 'Couldn’t remove it' });
    }
  };

  // The frame's inner circle is 72% of its box, so size the box to match the crop circle.
  const framed = Boolean(frame && frame !== 'none');
  const outer = framed ? Math.round(VIEW / 0.72) : VIEW + 16;
  const inset = (outer - VIEW) / 2;

  const nudge = (dx: number, dy: number) => setPan((p) => clampPan({ x: p.x + dx, y: p.y + dy }));

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={cn('relative rounded-full transition-transform', over && 'scale-105')}
        onDragOver={(e) => {
          if (disabled) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!disabled) open(e.dataTransfer.files?.[0]);
        }}
      >
        <ProfileFrame name={name} frame={frame} colors={colors} src={current} size={size} />
        {!disabled && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="absolute bottom-0 right-0 grid h-9 w-9 place-items-center rounded-full border-2 border-ink bg-pink text-on-pink shadow-print-sm transition-transform hover:scale-110"
            aria-label={current ? 'Change profile picture' : 'Add a profile picture'}
          >
            <Camera className="h-4 w-4" />
          </button>
        )}
        {over && <span className="pointer-events-none absolute inset-0 rounded-full border-[3px] border-dashed border-pink" aria-hidden />}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          open(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {/* Only an upload can be removed; the Google picture is what's underneath. */}
      {!disabled && current?.startsWith('data:') && (
        <button type="button" onClick={() => void remove()} className="inline-flex items-center gap-1 text-xs text-ink-soft underline underline-offset-4 hover:text-ink">
          <Trash2 className="h-3 w-3" /> Remove picture
        </button>
      )}

      <Dialog open={Boolean(img)} onOpenChange={(o) => !o && setImg(null)}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-sm">
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-2xl font-extrabold">Your picture</DialogTitle>
            <DialogDescription>Drag to move it, zoom to fit. Arrow keys move it too.</DialogDescription>
          </DialogHeader>
          {img && (
            <div className="flex flex-col items-center gap-4">
              <div
                role="application"
                tabIndex={0}
                aria-label="Picture position. Use arrow keys to move, plus and minus to zoom."
                className="relative cursor-grab touch-none select-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-4 active:cursor-grabbing"
                style={{ width: outer, height: outer }}
                onPointerDown={(e) => {
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (d) setPan(clampPan({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y }));
                }}
                onPointerUp={() => (drag.current = null)}
                onWheel={(e) => setZoom((z) => Math.max(1, Math.min(4, z - e.deltaY * 0.002)))}
                onKeyDown={(e) => {
                  const k: Record<string, [number, number]> = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
                  if (k[e.key]) {
                    e.preventDefault();
                    nudge(...k[e.key]);
                  } else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(4, z + 0.1));
                  else if (e.key === '-') setZoom((z) => Math.max(1, z - 0.1));
                }}
              >
                <div className="absolute overflow-hidden rounded-full border-2 border-ink bg-card" style={{ inset }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.src}
                    alt=""
                    draggable={false}
                    className="absolute left-1/2 top-1/2 max-w-none"
                    style={{
                      width: img.naturalWidth * scale,
                      height: img.naturalHeight * scale,
                      transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))`,
                    }}
                  />
                </div>
                {/* Your frame, drawn over the picture as it will appear */}
                <div className="pointer-events-none absolute inset-0">
                  <ProfileFrame name="" frame={frame} colors={colors} size={outer} className="opacity-90 [&>span:last-child]:invisible" />
                </div>
              </div>
              <div className="flex w-full items-center gap-3">
                <button type="button" onClick={() => setZoom((z) => Math.max(1, z - 0.2))} className="btn-press h-9 w-9 shrink-0 bg-card px-0 [--press:2px]" aria-label="Zoom out">
                  <Minus className="h-4 w-4" />
                </button>
                <Slider value={[zoom]} min={1} max={4} step={0.01} onValueChange={([v]) => setZoom(v)} aria-label="Zoom" className="flex-1" />
                <button type="button" onClick={() => setZoom((z) => Math.min(4, z + 0.2))} className="btn-press h-9 w-9 shrink-0 bg-card px-0 [--press:2px]" aria-label="Zoom in">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <div className="grid w-full grid-cols-2 gap-2">
                <button type="button" onClick={() => setImg(null)} className="btn-press h-11 bg-card [--press:3px]">
                  Cancel
                </button>
                <button type="button" onClick={() => void save()} disabled={saving} className="btn-press h-11 bg-pink text-on-pink [--press:3px]">
                  {saving ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
