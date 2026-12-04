'use client';

/**
 * Client-side sticker extraction and compression for iPhone native stickers
 * (Memoji, Photo Cutouts, Genmoji) and clipboard sticker images.
 * Preserves alpha transparency (no white background fill) and fits within
 * the server's ~70 KB budget so stickers stay crisp and lightweight.
 */

const MAX_DIM = 256;
const MAX_DATA_URL_CHARS = 92_000;

export type CompressedSticker = {
  dataUrl: string;
  width: number;
  height: number;
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that sticker image'));
    img.src = src;
  });
}

function encodeCanvas(img: HTMLImageElement, maxSide: number): CompressedSticker {
  const nw = img.naturalWidth || MAX_DIM;
  const nh = img.naturalHeight || MAX_DIM;
  const scale = Math.min(1, maxSide / Math.max(nw, nh));
  const width = Math.max(48, Math.round(nw * scale));
  const height = Math.max(48, Math.round(nh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  // Prefer WebP (supports full transparency at a fraction of PNG size).
  let dataUrl = canvas.toDataURL('image/webp', 0.86);
  const supportsWebp = dataUrl.startsWith('data:image/webp');

  if (supportsWebp) {
    for (let q = 0.78; dataUrl.length > MAX_DATA_URL_CHARS && q >= 0.42; q -= 0.12) {
      dataUrl = canvas.toDataURL('image/webp', q);
    }
  } else {
    dataUrl = canvas.toDataURL('image/png');
  }

  return { dataUrl, width, height };
}

export async function compressStickerBlob(blob: Blob): Promise<CompressedSticker> {
  if (blob.size > 15 * 1024 * 1024) {
    throw new Error('That sticker file is too large');
  }
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objectUrl);
    return compressLoadedStickerImage(img);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressStickerUrl(src: string): Promise<CompressedSticker> {
  const img = await loadImage(src);
  return compressLoadedStickerImage(img);
}

export function compressLoadedStickerImage(img: HTMLImageElement): CompressedSticker {
  const sizes = [MAX_DIM, 208, 168, 128];
  let best = encodeCanvas(img, sizes[0]);
  for (let i = 1; i < sizes.length && best.dataUrl.length > MAX_DATA_URL_CHARS; i++) {
    best = encodeCanvas(img, sizes[i]);
  }
  if (best.dataUrl.length > MAX_DATA_URL_CHARS) {
    throw new Error('Sticker is too detailed to compress — try another one');
  }
  return best;
}

export type ExtractedClipboardSticker =
  | { kind: 'blob'; blob: Blob }
  | { kind: 'src'; src: string }
  | null;

/**
 * Extracts a sticker image from a Paste event's DataTransfer.
 * Handles direct image blobs (iOS Memoji/cutout stickers, desktop clipboard)
 * as well as HTML fragments containing an inline data:/blob: <img>.
 */
export function extractStickerFromClipboard(
  clipboardData: DataTransfer | null
): ExtractedClipboardSticker {
  if (!clipboardData) return null;

  if (clipboardData.items) {
    for (let i = 0; i < clipboardData.items.length; i++) {
      const item = clipboardData.items[i];
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) return { kind: 'blob', blob: file };
      }
    }
  }

  if (clipboardData.files) {
    for (let i = 0; i < clipboardData.files.length; i++) {
      const file = clipboardData.files[i];
      if (file.type && file.type.startsWith('image/')) {
        return { kind: 'blob', blob: file };
      }
    }
  }

  const html = clipboardData.getData('text/html');
  if (html && /<img\b/i.test(html)) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const img = doc.querySelector('img');
    const src = img?.getAttribute('src') ?? '';
    if (src.startsWith('data:image/') || src.startsWith('blob:')) {
      return { kind: 'src', src };
    }
  }

  return null;
}
