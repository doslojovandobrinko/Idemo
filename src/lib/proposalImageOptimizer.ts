/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO PARTNER PROPOSAL IMAGE OPTIMIZER & URI FIREWALL
 * Automatically resizes and compresses partner-uploaded camera photos (e.g. 12MP–48MP iPhone photos)
 * into crisp editorial JPEG data URLs so submissions succeed quickly on mobile networks
 * and stay well within database & Edge Function payload limits.
 */

export interface ProposalImageOptimizeOptions {
  /** Maximum pixel width of the optimized editorial photo (default: 1600) */
  maxWidth?: number;
  /** Maximum pixel height of the optimized editorial photo (default: 1200) */
  maxHeight?: number;
  /** Target maximum data-URL character length (default: 195_000 ≈ 145 KB binary) */
  maxDataUrlChars?: number;
  /** Initial JPEG quality (default: 0.84) */
  initialQuality?: number;
}

const MAX_INPUT_FILE_BYTES = 25 * 1024 * 1024; // 25 MB raw camera photo guard

/**
 * Validates that a proposal image reference uses a safe, supported format:
 * - https:// or http:// URL
 * - site-relative path starting with /
 * - governed private storage reference (recommendation-media/...)
 * - raster base64 data URI (jpeg, jpg, png, webp)
 * Explicitly rejects javascript:, SVG data URIs, and script tags.
 */
export function isSafeProposalImageRef(value: string | null | undefined): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.includes('<script') || lower.startsWith('javascript:') || lower.startsWith('data:image/svg')) {
    return false;
  }
  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('recommendation-media/') ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[a-z0-9+/=\s]+$/i.test(trimmed)
  ) {
    return true;
  }
  return false;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected photo file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
    img.src = src;
  });
}

function renderScaledJpeg(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  maxWidth: number,
  maxHeight: number,
  quality: number
): string {
  const scale = Math.min(1, maxWidth / Math.max(1, srcWidth), maxHeight / Math.max(1, srcHeight));
  const targetW = Math.max(1, Math.round(srcWidth * scale));
  const targetH = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  // Fill white backing for transparent PNGs converted to JPEG
  ctx.fillStyle = '#FAF9F5';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, targetW, targetH);

  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Optimizes a partner-selected image File into a crisp, compact editorial JPEG data URL.
 * Works cleanly with high-resolution mobile photos (iOS Safari / Android Chrome / Desktop).
 */
export async function optimizeProposalImageFile(
  file: File,
  options: ProposalImageOptimizeOptions = {}
): Promise<string> {
  if (!file) {
    throw new Error('No image file provided.');
  }
  if (file.type && file.type.toLowerCase() === 'image/svg+xml') {
    throw new Error('SVG files are not supported. Please upload a JPEG, PNG, or WebP photo.');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('Selected photo exceeds the 25 MB file limit.');
  }

  const maxWidth = options.maxWidth ?? 1600;
  const maxHeight = options.maxHeight ?? 1200;
  const maxDataUrlChars = options.maxDataUrlChars ?? 195_000;
  const initialQuality = options.initialQuality ?? 0.84;

  // Non-browser / headless fallback
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return readFileAsDataUrl(file);
  }

  let bitmap: ImageBitmap | null = null;
  let objectUrl: string | null = null;
  let source: CanvasImageSource;
  let srcWidth: number;
  let srcHeight: number;

  try {
    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file);
        source = bitmap;
        srcWidth = bitmap.width;
        srcHeight = bitmap.height;
      } catch {
        // Fallback to HTMLImageElement + object URL if createImageBitmap rejects format
        objectUrl = URL.createObjectURL(file);
        const img = await loadImageElement(objectUrl);
        source = img;
        srcWidth = img.naturalWidth || img.width;
        srcHeight = img.naturalHeight || img.height;
      }
    } else {
      objectUrl = URL.createObjectURL(file);
      const img = await loadImageElement(objectUrl);
      source = img;
      srcWidth = img.naturalWidth || img.width;
      srcHeight = img.naturalHeight || img.height;
    }

    // Step 1: Try crisp editorial quality tiers at full target resolution
    const qualitySteps = [initialQuality, 0.76, 0.68, 0.58];
    let bestDataUrl = '';

    for (const q of qualitySteps) {
      bestDataUrl = renderScaledJpeg(source, srcWidth, srcHeight, maxWidth, maxHeight, q);
      if (bestDataUrl.length <= maxDataUrlChars) {
        return bestDataUrl;
      }
    }

    // Step 2: If photo has very dense detail (e.g. foliage/panorama), step down dimensions gently
    const dimensionSteps: Array<[number, number, number]> = [
      [Math.min(maxWidth, 1280), Math.min(maxHeight, 960), 0.74],
      [Math.min(maxWidth, 1080), Math.min(maxHeight, 810), 0.70],
      [960, 720, 0.66],
    ];

    for (const [w, h, q] of dimensionSteps) {
      bestDataUrl = renderScaledJpeg(source, srcWidth, srcHeight, w, h, q);
      if (bestDataUrl.length <= maxDataUrlChars) {
        return bestDataUrl;
      }
    }

    return bestDataUrl;
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
