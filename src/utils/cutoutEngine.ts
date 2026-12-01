import type {
  FontFamilyId,
  RenderedPageData,
  TextSpanInfo,
} from '../types/editor';

export interface MarqueeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExtractedMarqueeText {
  text: string;
  fontFamily: FontFamilyId;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  color: string;
}

export interface CutoutAnalysisResult {
  backgroundColor: string;
  cutoutDataUrl: string;
  foregroundPixelCount: number;
  extractedText: ExtractedMarqueeText | null;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load rendered page image'));
    img.src = src;
  });
}

function detectBorderBackgroundRgb(
  data: Uint8ClampedArray,
  width: number,
  height: number
): { r: number; g: number; b: number } {
  const buckets = new Map<string, { count: number; rSum: number; gSum: number; bSum: number }>();

  const recordPixel = (px: number, py: number) => {
    const idx = (py * width + px) * 4;
    const a = data[idx + 3];
    if (a < 128) return;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    // Quantize into 8-unit bins to find dominant border/background color
    const qr = Math.round(r / 8) * 8;
    const qg = Math.round(g / 8) * 8;
    const qb = Math.round(b / 8) * 8;
    const key = `${qr},${qg},${qb}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.rSum += r;
      existing.gSum += g;
      existing.bSum += b;
    } else {
      buckets.set(key, { count: 1, rSum: r, gSum: g, bSum: b });
    }
  };

  const borderDepth = Math.min(3, Math.floor(Math.min(width, height) / 4));
  for (let d = 0; d <= borderDepth; d++) {
    for (let x = d; x < width - d; x++) {
      recordPixel(x, d);
      recordPixel(x, height - 1 - d);
    }
    for (let y = d; y < height - d; y++) {
      recordPixel(d, y);
      recordPixel(width - 1 - d, y);
    }
  }

  let best: { count: number; rSum: number; gSum: number; bSum: number } | null = null;
  for (const entry of buckets.values()) {
    if (!best || entry.count > best.count) {
      best = entry;
    }
  }

  if (!best || best.count === 0) {
    return { r: 255, g: 255, b: 255 };
  }

  return {
    r: Math.round(best.rSum / best.count),
    g: Math.round(best.gSum / best.count),
    b: Math.round(best.bSum / best.count),
  };
}

export function extractTextInsideMarquee(
  spans: TextSpanInfo[],
  rect: MarqueeRect
): ExtractedMarqueeText | null {
  const matched = spans.filter((span) => {
    const cx = span.x + span.width / 2;
    const cy = span.y + span.height / 2;
    const overlapsHoriz =
      span.x < rect.x + rect.width && span.x + span.width > rect.x;
    const overlapsVert =
      span.y < rect.y + rect.height && span.y + span.height > rect.y;
    const centerInside =
      cx >= rect.x - 4 &&
      cx <= rect.x + rect.width + 4 &&
      cy >= rect.y - 4 &&
      cy <= rect.y + rect.height + 4;
    return (centerInside || (overlapsHoriz && overlapsVert)) && span.text.trim().length > 0;
  });

  if (matched.length === 0) return null;

  // Group into visual lines by baseline/top Y
  const sorted = [...matched].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: TextSpanInfo[][] = [];

  for (const span of sorted) {
    const lastLine = lines[lines.length - 1];
    if (
      lastLine &&
      Math.abs(span.y - lastLine[0].y) <= Math.max(4, lastLine[0].fontSize * 0.55)
    ) {
      lastLine.push(span);
    } else {
      lines.push([span]);
    }
  }

  const textLines = lines.map((line) => {
    line.sort((a, b) => a.x - b.x);
    let joined = '';
    for (let i = 0; i < line.length; i++) {
      if (i > 0) {
        const gap = line[i].x - (line[i - 1].x + line[i - 1].width);
        if (gap > line[i].fontSize * 0.18 && !joined.endsWith(' ') && !line[i].text.startsWith(' ')) {
          joined += ' ';
        }
      }
      joined += line[i].text;
    }
    return joined.trimEnd();
  });

  // Pick dominant font style by character count
  const counts = new Map<string, { score: number; span: TextSpanInfo }>();
  for (const s of matched) {
    const k = `${s.fontFamily}|${s.fontSize}|${s.bold}|${s.italic}|${s.color}`;
    const prev = counts.get(k);
    if (prev) prev.score += s.text.length;
    else counts.set(k, { score: s.text.length, span: s });
  }
  let top = matched[0];
  let bestScore = -1;
  for (const item of counts.values()) {
    if (item.score > bestScore) {
      bestScore = item.score;
      top = item.span;
    }
  }

  return {
    text: textLines.join('\n'),
    fontFamily: top.fontFamily,
    fontSize: top.fontSize,
    bold: top.bold,
    italic: top.italic,
    color: top.color,
  };
}

export async function analyzeMarqueeSelection(
  page: RenderedPageData,
  rect: MarqueeRect,
  tolerance = 36
): Promise<CutoutAnalysisResult> {
  const img = await loadImage(page.imageDataUrl);
  const scaleX = img.naturalWidth / page.widthPt;
  const scaleY = img.naturalHeight / page.heightPt;

  const sx = Math.max(0, Math.floor(rect.x * scaleX));
  const sy = Math.max(0, Math.floor(rect.y * scaleY));
  const sw = Math.max(2, Math.min(img.naturalWidth - sx, Math.ceil(rect.width * scaleX)));
  const sh = Math.max(2, Math.min(img.naturalHeight - sy, Math.ceil(rect.height * scaleY)));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not initialize cutout canvas');
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  const imageData = ctx.getImageData(0, 0, sw, sh);
  const data = imageData.data;

  // 1. Sample local background color from the marquee border
  const bg = detectBorderBackgroundRgb(data, sw, sh);
  const backgroundColor = rgbToHex(bg.r, bg.g, bg.b);

  // 2. Remove background pixels and de-fringe anti-aliased edges
  const featherRange = 28;
  let foregroundPixelCount = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a === 0) continue;

    const dr = r - bg.r;
    const dg = g - bg.g;
    const db = b - bg.b;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    if (dist <= tolerance) {
      data[i + 3] = 0;
    } else if (dist < tolerance + featherRange) {
      const alphaFrac = (dist - tolerance) / featherRange;
      const clampedFrac = Math.max(0.05, Math.min(1, alphaFrac));
      // Un-premultiply background tint on edge pixels to avoid light halos
      data[i] = Math.max(0, Math.min(255, Math.round((r - (1 - clampedFrac) * bg.r) / clampedFrac)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round((g - (1 - clampedFrac) * bg.g) / clampedFrac)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round((b - (1 - clampedFrac) * bg.b) / clampedFrac)));
      data[i + 3] = Math.round(a * clampedFrac);
      foregroundPixelCount += 1;
    } else {
      foregroundPixelCount += 1;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  const extractedText = extractTextInsideMarquee(page.textSpans, rect);

  return {
    backgroundColor,
    cutoutDataUrl: canvas.toDataURL('image/png'),
    foregroundPixelCount,
    extractedText,
  };
}

export async function copyCutoutToSystemClipboard(
  dataUrl: string,
  extractedText?: string | null
): Promise<'image+text' | 'image' | 'text' | 'internal-only'> {
  if (!navigator.clipboard) return 'internal-only';

  try {
    const res = await fetch(dataUrl);
    const pngBlob = await res.blob();

    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
      const items: Record<string, Blob> = { 'image/png': pngBlob };
      if (extractedText && extractedText.trim().length > 0) {
        items['text/plain'] = new Blob([extractedText], { type: 'text/plain' });
      }
      try {
        await navigator.clipboard.write([new ClipboardItem(items)]);
        return extractedText ? 'image+text' : 'image';
      } catch {
        // Retry image-only if multi-mime ClipboardItem is restricted
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
        return 'image';
      }
    }
  } catch {
    // Fall back to text-only if image clipboard fails
  }

  if (extractedText && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(extractedText);
      return 'text';
    } catch {
      return 'internal-only';
    }
  }

  return 'internal-only';
}

export async function sampleBackgroundHexForRect(
  page: RenderedPageData | undefined,
  rect: MarqueeRect
): Promise<string> {
  if (!page?.imageDataUrl) return '#ffffff';
  try {
    const img = await loadImage(page.imageDataUrl);
    const scaleX = img.naturalWidth / page.widthPt;
    const scaleY = img.naturalHeight / page.heightPt;

    const sx = Math.max(0, Math.floor(rect.x * scaleX));
    const sy = Math.max(0, Math.floor(rect.y * scaleY));
    const sw = Math.max(2, Math.min(img.naturalWidth - sx, Math.ceil(rect.width * scaleX)));
    const sh = Math.max(2, Math.min(img.naturalHeight - sy, Math.ceil(rect.height * scaleY)));

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return '#ffffff';

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;
    const bg = detectBorderBackgroundRgb(data, sw, sh);

    if (bg.r >= 246 && bg.g >= 246 && bg.b >= 246) {
      return '#ffffff';
    }
    return rgbToHex(bg.r, bg.g, bg.b);
  } catch {
    return '#ffffff';
  }
}
