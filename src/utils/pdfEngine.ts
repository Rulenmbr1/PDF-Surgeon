import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  PDFDocument,
  StandardFonts,
  rgb,
  PDFFont,
} from 'pdf-lib';
import type {
  ActiveTextStyle,
  DetectedFontStyle,
  FontFamilyId,
  FormFieldElement,
  FormFieldType,
  PageElement,
  RenderedPageData,
  TextAlign,
  TextSpanInfo,
} from '../types/editor';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

function hexToRgbValues(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return { r, g, b };
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return { r, g, b };
  }
  return { r: 0.06, g: 0.09, b: 0.16 };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function classifyFont(rawName: string, styleFamily?: string): {
  fontFamily: FontFamilyId;
  bold: boolean;
  italic: boolean;
  displayLabel: string;
} {
  const lower = (rawName + ' ' + (styleFamily || '')).toLowerCase();
  const bold = /bold|black|heavy|semibold|demibold|\bb\b|-bd|700|800/.test(lower);
  const italic = /italic|oblique|slant|\bi\b|-it/.test(lower);

  let fontFamily: FontFamilyId = 'helvetica';
  if (/courier|mono|consolas|menlo|inconsolata|jetbrains|code/.test(lower)) {
    fontFamily = 'courier';
  } else if (/times|serif|georgia|garamond|cambria|palatino|baskerville/.test(lower) && !/sans-serif/.test(lower)) {
    fontFamily = 'times';
  } else {
    fontFamily = 'helvetica';
  }

  // Clean display label without subset prefix like ABCDEE+
  const cleanedRaw = rawName.includes('+') ? rawName.split('+')[1] : rawName;
  const fallbackName =
    fontFamily === 'times' ? 'Times New Roman' : fontFamily === 'courier' ? 'Courier' : 'Helvetica';
  const displayLabel = cleanedRaw && !cleanedRaw.startsWith('g_d') ? cleanedRaw : fallbackName;

  return { fontFamily, bold, italic, displayLabel };
}

function sampleInkColorFromCanvas(
  ctx: CanvasRenderingContext2D,
  xPt: number,
  yPt: number,
  wPt: number,
  hPt: number,
  scale: number
): string {
  try {
    const px = Math.max(0, Math.floor(xPt * scale));
    const py = Math.max(0, Math.floor(yPt * scale));
    const pw = Math.max(1, Math.min(ctx.canvas.width - px, Math.ceil(wPt * scale)));
    const ph = Math.max(1, Math.min(ctx.canvas.height - py, Math.ceil(hPt * scale)));
    if (pw <= 0 || ph <= 0) return '#0f172a';

    const data = ctx.getImageData(px, py, pw, ph).data;
    let bestR = 15;
    let bestG = 23;
    let bestB = 42;
    let lowestLum = 999;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 100) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      // Ignore near-white background pixels
      if (r > 235 && g > 235 && b > 235) continue;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum < lowestLum) {
        lowestLum = lum;
        bestR = r;
        bestG = g;
        bestB = b;
      }
    }

    if (lowestLum < 999) {
      return rgbToHex(bestR, bestG, bestB);
    }
  } catch {
    // Fallback on canvas read failure
  }
  return '#0f172a';
}

export async function loadPdfDocument(pdfBytes: Uint8Array): Promise<{
  pages: RenderedPageData[];
  detectedStyles: DetectedFontStyle[];
}> {
  // Clone bytes because pdfjs transfers buffer to worker
  const copyBytes = new Uint8Array(pdfBytes);
  const loadingTask = pdfjsLib.getDocument({ data: copyBytes });
  const pdfDoc = await loadingTask.promise;

  const pages: RenderedPageData[] = [];
  const styleMap = new Map<string, DetectedFontStyle>();
  const renderScale = 2;

  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const viewport1x = page.getViewport({ scale: 1 });
    const viewportRender = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewportRender.width);
    canvas.height = Math.ceil(viewportRender.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvas,
      canvasContext: ctx,
      viewport: viewportRender,
    }).promise;

    const textContent = await page.getTextContent();
    const textSpans: TextSpanInfo[] = [];

    for (const rawItem of textContent.items) {
      if (!('str' in rawItem) || !rawItem.str || !rawItem.str.trim()) continue;
      const item = rawItem;
      const tx = pdfjsLib.Util.transform(viewport1x.transform, item.transform);
      const rawSize = Math.hypot(item.transform[0], item.transform[1]) || item.height || 11;
      const fontSize = Math.max(6, Math.min(96, Math.round(rawSize * 2) / 2));

      let resolvedFontName = item.fontName || 'Helvetica';
      try {
        if (page.commonObjs.has(item.fontName)) {
          const fontObj = page.commonObjs.get(item.fontName) as { name?: string } | null;
          if (fontObj?.name) {
            resolvedFontName = fontObj.name;
          }
        }
      } catch {
        // Ignore commonObjs miss
      }

      const styleInfo = textContent.styles[item.fontName];
      const classified = classifyFont(resolvedFontName, styleInfo?.fontFamily);

      const x = Math.max(0, tx[4]);
      const height = Math.max(fontSize * 1.15, item.height || fontSize * 1.15);
      const y = Math.max(0, tx[5] - fontSize * 0.88);
      const width = Math.max(8, item.width || rawItem.str.length * fontSize * 0.5);

      const color = sampleInkColorFromCanvas(ctx, x, y, width, height, renderScale);

      textSpans.push({
        text: item.str,
        x,
        y,
        width,
        height,
        fontFamily: classified.fontFamily,
        fontSize,
        bold: classified.bold,
        italic: classified.italic,
        rawFontName: classified.displayLabel,
        color,
      });

      const key = `${classified.fontFamily}|${fontSize}|${classified.bold}|${classified.italic}|${color}`;
      const existing = styleMap.get(key);
      if (existing) {
        existing.count += item.str.trim().length;
      } else {
        styleMap.set(key, {
          id: key,
          fontFamily: classified.fontFamily,
          fontSize,
          bold: classified.bold,
          italic: classified.italic,
          color,
          rawFontName: classified.displayLabel,
          sampleText: item.str.trim().slice(0, 28),
          count: item.str.trim().length,
        });
      }
    }

    pages.push({
      pageIndex: i - 1,
      widthPt: viewport1x.width,
      heightPt: viewport1x.height,
      renderScale,
      imageDataUrl: canvas.toDataURL('image/png'),
      textSpans,
    });

    page.cleanup();
  }

  await pdfDoc.cleanup();
  await loadingTask.destroy();

  const detectedStyles = Array.from(styleMap.values()).sort((a, b) => b.count - a.count);

  return { pages, detectedStyles };
}

export async function createBlankPdfBytes(
  widthPt = 612,
  heightPt = 792
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([widthPt, heightPt]);
  return await doc.save();
}

export async function addBlankPageToPdf(
  pdfBytes: Uint8Array,
  widthPt = 612,
  heightPt = 792
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes);
  doc.addPage([widthPt, heightPt]);
  return await doc.save();
}

export async function duplicatePageInPdf(
  pdfBytes: Uint8Array,
  pageIndex: number
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes);
  const [copied] = await doc.copyPages(doc, [pageIndex]);
  doc.insertPage(pageIndex + 1, copied);
  return await doc.save();
}

export async function deletePageFromPdf(
  pdfBytes: Uint8Array,
  pageIndex: number
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes);
  if (doc.getPageCount() <= 1) {
    throw new Error('Cannot delete the only remaining page.');
  }
  doc.removePage(pageIndex);
  return await doc.save();
}

export async function createSampleDocumentBytes(): Promise<{
  bytes: Uint8Array;
  suggestedElements: PageElement[];
}> {
  const doc = await PDFDocument.create();
  const helvetica = await doc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const times = await doc.embedFont(StandardFonts.TimesRoman);
  const timesBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const courier = await doc.embedFont(StandardFonts.Courier);

  const page1 = doc.addPage([612, 792]);
  const ink = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.39, 0.45, 0.55);
  const accent = rgb(0.145, 0.388, 0.922);

  // Header
  page1.drawText('NORTHSTAR FIELD SERVICES LLC', {
    x: 54,
    y: 730,
    size: 18,
    font: helveticaBold,
    color: ink,
  });
  page1.drawText('Service Work Order & Client Authorization', {
    x: 54,
    y: 708,
    size: 11,
    font: helvetica,
    color: muted,
  });
  page1.drawText('DOC-REF: NS-2026-0418', {
    x: 420,
    y: 732,
    size: 10,
    font: courier,
    color: accent,
  });

  page1.drawRectangle({
    x: 54,
    y: 690,
    width: 504,
    height: 1.5,
    color: rgb(0.85, 0.88, 0.92),
  });

  // Client Details Box labels
  page1.drawText('1. Client & Site Details', {
    x: 54,
    y: 660,
    size: 13,
    font: helveticaBold,
    color: ink,
  });

  page1.drawText('Client / Company Name:', {
    x: 54,
    y: 632,
    size: 10.5,
    font: helveticaBold,
    color: ink,
  });
  page1.drawRectangle({
    x: 195,
    y: 625,
    width: 363,
    height: 22,
    borderColor: rgb(0.78, 0.82, 0.88),
    borderWidth: 1,
    color: rgb(0.98, 0.99, 1),
  });

  page1.drawText('Service Date:', {
    x: 54,
    y: 598,
    size: 10.5,
    font: helveticaBold,
    color: ink,
  });
  page1.drawRectangle({
    x: 195,
    y: 591,
    width: 150,
    height: 22,
    borderColor: rgb(0.78, 0.82, 0.88),
    borderWidth: 1,
    color: rgb(0.98, 0.99, 1),
  });

  page1.drawText('Authorized Amount:', {
    x: 365,
    y: 598,
    size: 10.5,
    font: helveticaBold,
    color: ink,
  });
  page1.drawRectangle({
    x: 472,
    y: 591,
    width: 86,
    height: 22,
    borderColor: rgb(0.78, 0.82, 0.88),
    borderWidth: 1,
    color: rgb(0.98, 0.99, 1),
  });

  // Outdated line item to demonstrate Whiteout + Replace
  page1.drawText('2. Legacy Rate Notice (Test Whiteout & Style Match Here)', {
    x: 54,
    y: 548,
    size: 13,
    font: helveticaBold,
    color: ink,
  });
  page1.drawText('Standard on-site diagnostic fee is billed at $185.00 per hour with a 2-hour minimum.', {
    x: 54,
    y: 524,
    size: 11,
    font: times,
    color: ink,
  });
  page1.drawText('Emergency dispatch surcharge: $95.00 flat rate (Legacy Schedule 2024-B).', {
    x: 54,
    y: 504,
    size: 11,
    font: times,
    color: ink,
  });

  // Scope block
  page1.drawText('3. Scope of Work Summary', {
    x: 54,
    y: 458,
    size: 13,
    font: helveticaBold,
    color: ink,
  });
  page1.drawRectangle({
    x: 54,
    y: 345,
    width: 504,
    height: 100,
    borderColor: rgb(0.78, 0.82, 0.88),
    borderWidth: 1,
    color: rgb(0.99, 0.99, 1),
  });

  // Terms in Times Roman
  page1.drawText('4. Standard Terms & Sign-Off', {
    x: 54,
    y: 306,
    size: 12,
    font: timesBold,
    color: ink,
  });
  page1.drawText(
    'By signing below, the Client authorizes Northstar Field Services LLC to execute the work described above.',
    {
      x: 54,
      y: 284,
      size: 10.5,
      font: times,
      color: muted,
    }
  );
  page1.drawText(
    'All invoices are net 30 days from completion unless otherwise specified in writing.',
    {
      x: 54,
      y: 268,
      size: 10.5,
      font: times,
      color: muted,
    }
  );

  // Checkbox & Signature line
  page1.drawRectangle({
    x: 54,
    y: 220,
    width: 16,
    height: 16,
    borderColor: ink,
    borderWidth: 1.2,
  });
  page1.drawText('Client confirms site access and power shutoff approval.', {
    x: 78,
    y: 224,
    size: 10.5,
    font: helvetica,
    color: ink,
  });

  page1.drawText('Authorized Signer:', {
    x: 54,
    y: 170,
    size: 10.5,
    font: helveticaBold,
    color: ink,
  });
  page1.drawRectangle({
    x: 165,
    y: 162,
    width: 240,
    height: 24,
    borderColor: rgb(0.78, 0.82, 0.88),
    borderWidth: 1,
  });

  const bytes = await doc.save();

  // Pre-seed editable form fields aligned directly with those boxes
  const suggestedElements: PageElement[] = [
    {
      id: 'sample-field-client',
      type: 'formField',
      pageIndex: 0,
      name: 'Field: Client Name',
      x: 196,
      y: 792 - 647,
      width: 360,
      height: 22,
      visible: true,
      locked: false,
      fieldKey: 'client_name',
      questionLabel: 'What is the Client or Company Name?',
      placeholder: 'Acme Manufacturing Corp.',
      defaultValue: '',
      fieldType: 'text',
      required: true,
      showBoxBorder: false,
      fontFamily: 'helvetica',
      fontSize: 11,
      bold: false,
      italic: false,
      color: '#0f172a',
      align: 'left',
    },
    {
      id: 'sample-field-date',
      type: 'formField',
      pageIndex: 0,
      name: 'Field: Service Date',
      x: 196,
      y: 792 - 613,
      width: 148,
      height: 22,
      visible: true,
      locked: false,
      fieldKey: 'service_date',
      questionLabel: 'Scheduled Service Date',
      placeholder: '2026-11-25',
      defaultValue: '',
      fieldType: 'date',
      required: true,
      showBoxBorder: false,
      fontFamily: 'courier',
      fontSize: 10.5,
      bold: false,
      italic: false,
      color: '#0f172a',
      align: 'left',
    },
    {
      id: 'sample-field-amount',
      type: 'formField',
      pageIndex: 0,
      name: 'Field: Authorized Amount',
      x: 473,
      y: 792 - 613,
      width: 84,
      height: 22,
      visible: true,
      locked: false,
      fieldKey: 'authorized_amount',
      questionLabel: 'Authorized Budget Amount (USD)',
      placeholder: '$1,450.00',
      defaultValue: '',
      fieldType: 'text',
      required: true,
      showBoxBorder: false,
      fontFamily: 'courier',
      fontSize: 10.5,
      bold: true,
      italic: false,
      color: '#0f172a',
      align: 'right',
    },
    {
      id: 'sample-field-scope',
      type: 'formField',
      pageIndex: 0,
      name: 'Field: Scope Summary',
      x: 58,
      y: 792 - 442,
      width: 496,
      height: 94,
      visible: true,
      locked: false,
      fieldKey: 'scope_summary',
      questionLabel: 'Describe the Scope of Work to perform on site',
      placeholder: 'Inspect main switchgear, replace thermal relays, and calibrate load sensors.',
      defaultValue: '',
      fieldType: 'multiline',
      required: false,
      showBoxBorder: false,
      fontFamily: 'helvetica',
      fontSize: 10.5,
      bold: false,
      italic: false,
      color: '#0f172a',
      align: 'left',
    },
    {
      id: 'sample-field-approval',
      type: 'formField',
      pageIndex: 0,
      name: 'Field: Site Access Checkbox',
      x: 54,
      y: 792 - 236,
      width: 16,
      height: 16,
      visible: true,
      locked: false,
      fieldKey: 'site_access_confirmed',
      questionLabel: 'Confirm site access and power shutoff approval?',
      placeholder: 'Yes',
      defaultValue: 'true',
      fieldType: 'checkbox',
      required: false,
      showBoxBorder: false,
      fontFamily: 'helvetica',
      fontSize: 12,
      bold: true,
      italic: false,
      color: '#2563eb',
      align: 'center',
    },
    {
      id: 'sample-field-signer',
      type: 'formField',
      pageIndex: 0,
      name: 'Field: Authorized Signer',
      x: 166,
      y: 792 - 186,
      width: 238,
      height: 24,
      visible: true,
      locked: false,
      fieldKey: 'authorized_signer',
      questionLabel: 'Full Name of Authorized Signer',
      placeholder: 'Jordan Vance',
      defaultValue: '',
      fieldType: 'text',
      required: true,
      showBoxBorder: false,
      fontFamily: 'times',
      fontSize: 12,
      bold: false,
      italic: true,
      color: '#0f172a',
      align: 'left',
    },
  ];

  return { bytes, suggestedElements };
}

function sanitizeWinAnsiText(input: string): string {
  // Standard PDF fonts in pdf-lib use WinAnsi encoding; replace unsupported glyphs safely
  return input
    .replace(/\r\n/g, '\n')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, '--')
    .replace(/\u2026/g, '...')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '?');
}

function wrapTextLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = sanitizeWinAnsiText(text);
  const paragraphs = safe.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/(\s+)/);
    let currentLine = '';

    for (const token of words) {
      const testLine = currentLine + token;
      const width = font.widthOfTextAtSize(testLine, fontSize);
      if (width > maxWidth && currentLine.trim().length > 0) {
        lines.push(currentLine.trimEnd());
        currentLine = token.trimStart();
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine.length > 0) {
      lines.push(currentLine.trimEnd());
    }
  }

  return lines;
}

async function dataUrlToPngOrJpgBytes(
  dataUrl: string
): Promise<{ kind: 'png' | 'jpg'; bytes: Uint8Array }> {
  if (dataUrl.startsWith('data:image/png;base64,')) {
    const bin = atob(dataUrl.split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { kind: 'png', bytes };
  }
  if (
    dataUrl.startsWith('data:image/jpeg;base64,') ||
    dataUrl.startsWith('data:image/jpg;base64,')
  ) {
    const bin = atob(dataUrl.split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { kind: 'jpg', bytes };
  }

  // Convert WebP / GIF / SVG dataUrl into PNG via offscreen canvas
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode image for PDF export'));
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 400;
  canvas.height = img.naturalHeight || 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(img, 0, 0);
  const pngUrl = canvas.toDataURL('image/png');
  const bin = atob(pngUrl.split(',')[1]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { kind: 'png', bytes };
}

export async function exportEditedPdf(
  pdfBytes: Uint8Array,
  elements: PageElement[],
  formValues: Record<string, string>
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBytes);
  const pages = doc.getPages();

  // Lazy-embed font cache
  const fontCache = new Map<string, PDFFont>();
  const getFont = async (
    family: FontFamilyId,
    bold: boolean,
    italic: boolean
  ): Promise<PDFFont> => {
    const key = `${family}-${bold}-${italic}`;
    const existing = fontCache.get(key);
    if (existing) return existing;

    let std = StandardFonts.Helvetica;
    if (family === 'helvetica') {
      if (bold && italic) std = StandardFonts.HelveticaBoldOblique;
      else if (bold) std = StandardFonts.HelveticaBold;
      else if (italic) std = StandardFonts.HelveticaOblique;
      else std = StandardFonts.Helvetica;
    } else if (family === 'times') {
      if (bold && italic) std = StandardFonts.TimesRomanBoldItalic;
      else if (bold) std = StandardFonts.TimesRomanBold;
      else if (italic) std = StandardFonts.TimesRomanItalic;
      else std = StandardFonts.TimesRoman;
    } else if (family === 'courier') {
      if (bold && italic) std = StandardFonts.CourierBoldOblique;
      else if (bold) std = StandardFonts.CourierBold;
      else if (italic) std = StandardFonts.CourierOblique;
      else std = StandardFonts.Courier;
    }

    const embedded = await doc.embedFont(std);
    fontCache.set(key, embedded);
    return embedded;
  };

  // Draw elements in exact bottom-to-top layer order!
  for (const el of elements) {
    if (!el.visible) continue;
    const page = pages[el.pageIndex];
    if (!page) continue;

    const { height: pageHeight } = page.getSize();

    if (el.type === 'whiteout') {
      const fill = hexToRgbValues(el.fillColor || '#ffffff');
      const border = el.borderColor ? hexToRgbValues(el.borderColor) : undefined;
      page.drawRectangle({
        x: el.x,
        y: pageHeight - el.y - el.height,
        width: el.width,
        height: el.height,
        color: rgb(fill.r, fill.g, fill.b),
        opacity: el.opacity ?? 1,
        borderColor: border ? rgb(border.r, border.g, border.b) : undefined,
        borderWidth: el.borderWidth ?? 0,
      });
    } else if (el.type === 'image') {
      const { kind, bytes } = await dataUrlToPngOrJpgBytes(el.dataUrl);
      const embedded =
        kind === 'png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      page.drawImage(embedded, {
        x: el.x,
        y: pageHeight - el.y - el.height,
        width: el.width,
        height: el.height,
        opacity: el.opacity ?? 1,
      });
    } else if (el.type === 'text') {
      if (el.backgroundColor) {
        const bg = hexToRgbValues(el.backgroundColor);
        page.drawRectangle({
          x: el.x,
          y: pageHeight - el.y - el.height,
          width: el.width,
          height: el.height,
          color: rgb(bg.r, bg.g, bg.b),
        });
      }

      const font = await getFont(el.fontFamily, el.bold, el.italic);
      const color = hexToRgbValues(el.color);
      const paddingX = 4;
      const paddingY = Math.max(0.5, Math.min(3, (el.height - el.fontSize * 0.9) / 2));
      const maxWidth = Math.max(12, el.width - paddingX * 2);
      const lines = wrapTextLines(el.text, font, el.fontSize, maxWidth);
      const lineHeight = el.fontSize * 1.25;

      lines.forEach((line, idx) => {
        const baselineY =
          pageHeight - el.y - paddingY - el.fontSize * 0.85 - idx * lineHeight;
        if (baselineY < pageHeight - el.y - el.height - el.fontSize * 0.35) return;
        const lineWidth = font.widthOfTextAtSize(line, el.fontSize);
        let drawX = el.x + paddingX;
        if (el.align === 'center') {
          drawX = el.x + (el.width - lineWidth) / 2;
        } else if (el.align === 'right') {
          drawX = el.x + el.width - paddingX - lineWidth;
        }

        page.drawText(line, {
          x: drawX,
          y: baselineY,
          size: el.fontSize,
          font,
          color: rgb(color.r, color.g, color.b),
        });
      });
    } else if (el.type === 'formField') {
      const ff: FormFieldElement = el;
      const val =
        formValues[ff.fieldKey] !== undefined
          ? formValues[ff.fieldKey]
          : ff.defaultValue;

      const hasReplacementValue =
        ff.fieldType === 'checkbox'
          ? val === 'true' || val === 'yes' || val === '1' || val === 'checked'
          : Boolean(val && val.trim().length > 0);

      // Only draw an optional box outline if the field has not been replaced with a value,
      // ensuring zero visual evidence of a form field on the final exported document.
      if (ff.showBoxBorder && !hasReplacementValue) {
        page.drawRectangle({
          x: ff.x,
          y: pageHeight - ff.y - ff.height,
          width: ff.width,
          height: ff.height,
          borderColor: rgb(0.58, 0.64, 0.72),
          borderWidth: 0.75,
        });
      }

      if (ff.fieldType === 'checkbox') {
        const isChecked = val === 'true' || val === 'yes' || val === '1' || val === 'checked';
        if (isChecked) {
          const color = hexToRgbValues(ff.color);
          const cx = ff.x + ff.width * 0.2;
          const cy = pageHeight - ff.y - ff.height * 0.55;
          page.drawLine({
            start: { x: cx, y: cy },
            end: { x: ff.x + ff.width * 0.44, y: pageHeight - ff.y - ff.height * 0.78 },
            thickness: Math.max(1.5, Math.min(ff.width, ff.height) * 0.14),
            color: rgb(color.r, color.g, color.b),
          });
          page.drawLine({
            start: { x: ff.x + ff.width * 0.44, y: pageHeight - ff.y - ff.height * 0.78 },
            end: { x: ff.x + ff.width * 0.82, y: pageHeight - ff.y - ff.height * 0.24 },
            thickness: Math.max(1.5, Math.min(ff.width, ff.height) * 0.14),
            color: rgb(color.r, color.g, color.b),
          });
        }
      } else if (val && val.trim().length > 0) {
        const font = await getFont(ff.fontFamily, ff.bold, ff.italic);
        const color = hexToRgbValues(ff.color);
        const paddingX = 4;
        const paddingY = Math.max(0.5, Math.min(3, (ff.height - ff.fontSize * 0.9) / 2));
        const maxWidth = Math.max(12, ff.width - paddingX * 2);
        const lines = wrapTextLines(val, font, ff.fontSize, maxWidth);
        const lineHeight = ff.fontSize * 1.25;

        lines.forEach((line, idx) => {
          const baselineY =
            pageHeight - ff.y - paddingY - ff.fontSize * 0.85 - idx * lineHeight;
          if (baselineY < pageHeight - ff.y - ff.height - ff.fontSize * 0.35) return;
          const lineWidth = font.widthOfTextAtSize(line, ff.fontSize);
          let drawX = ff.x + paddingX;
          if (ff.align === 'center') {
            drawX = ff.x + (ff.width - lineWidth) / 2;
          } else if (ff.align === 'right') {
            drawX = ff.x + ff.width - paddingX - lineWidth;
          }
          page.drawText(line, {
            x: drawX,
            y: baselineY,
            size: ff.fontSize,
            font,
            color: rgb(color.r, color.g, color.b),
          });
        });
      }
    }
  }

  return await doc.save();
}

export function formatFontFamilyName(family: FontFamilyId): string {
  switch (family) {
    case 'times':
      return 'Times New Roman';
    case 'courier':
      return 'Courier';
    default:
      return 'Helvetica';
  }
}

export function getCssFontFamily(family: FontFamilyId): string {
  switch (family) {
    case 'times':
      return '"Times New Roman", Times, Georgia, serif';
    case 'courier':
      return '"Courier New", Courier, monospace';
    default:
      return 'Helvetica, Arial, sans-serif';
  }
}

export function alignToCss(align: TextAlign): 'left' | 'center' | 'right' {
  return align;
}

export function matchTextStyleUnderRect(
  page: RenderedPageData | undefined,
  rect: { x: number; y: number; width: number; height: number },
  fallback: ActiveTextStyle
): ActiveTextStyle & { fieldType: FormFieldType; matchedText?: string } {
  const spans = page?.textSpans || [];
  let bestSpan: TextSpanInfo | null = null;
  let bestOverlapArea = 0;

  for (const span of spans) {
    const ix = Math.max(
      0,
      Math.min(rect.x + rect.width, span.x + span.width) - Math.max(rect.x, span.x)
    );
    const iy = Math.max(
      0,
      Math.min(rect.y + rect.height, span.y + span.height) - Math.max(rect.y, span.y)
    );
    const area = ix * iy;
    if (area > bestOverlapArea) {
      bestOverlapArea = area;
      bestSpan = span;
    }
  }

  // Fallback to nearest span within 18pt if user dragged slightly offset from text
  if (!bestSpan && spans.length > 0) {
    const rCx = rect.x + rect.width / 2;
    const rCy = rect.y + rect.height / 2;
    let bestDist = Infinity;
    for (const span of spans) {
      const dx = Math.max(rect.x - (span.x + span.width), span.x - (rect.x + rect.width), 0);
      const dy = Math.max(rect.y - (span.y + span.height), span.y - (rect.y + rect.height), 0);
      const edgeDist = Math.hypot(dx, dy);
      if (edgeDist <= 18) {
        const sCx = span.x + span.width / 2;
        const sCy = span.y + span.height / 2;
        const dist = edgeDist * 100 + Math.hypot(rCx - sCx, rCy - sCy);
        if (dist < bestDist) {
          bestDist = dist;
          bestSpan = span;
        }
      }
    }
  }

  const fontFamily = bestSpan ? bestSpan.fontFamily : fallback.fontFamily;
  const fontSize = bestSpan ? bestSpan.fontSize : fallback.fontSize;
  const bold = bestSpan ? bestSpan.bold : fallback.bold;
  const italic = bestSpan ? bestSpan.italic : fallback.italic;
  const color = bestSpan ? bestSpan.color : fallback.color;

  // Infer alignment if span sits clearly centered or right-aligned inside the box
  let align: TextAlign = fallback.align;
  if (bestSpan && rect.width > bestSpan.width + 12) {
    const leftGap = bestSpan.x - rect.x;
    const rightGap = rect.x + rect.width - (bestSpan.x + bestSpan.width);
    if (leftGap > 8 && rightGap <= Math.max(8, leftGap * 0.45)) {
      align = 'right';
    } else if (leftGap > 8 && rightGap > 8 && Math.abs(leftGap - rightGap) <= 10) {
      align = 'center';
    } else {
      align = 'left';
    }
  }

  const fieldType: FormFieldType =
    rect.height > Math.max(40, fontSize * 2.6) ? 'multiline' : 'text';

  return {
    fontFamily,
    fontSize,
    bold,
    italic,
    color,
    align,
    fieldType,
    matchedText: bestSpan?.text?.trim(),
  };
}
