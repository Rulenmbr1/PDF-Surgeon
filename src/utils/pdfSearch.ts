import { isDesktopExecutable } from './storage';

export type PdfRepositorySource = 'wikimedia' | 'archive';

export interface OnlinePdfResult {
  id: string;
  fileName: string;
  title: string;
  source: PdfRepositorySource;
  sourceLabel: string;
  downloadUrl: string;
  pageUrl: string;
  sizeBytes?: number;
  creator?: string;
  date?: string;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function normalizeQuery(raw: string): string {
  return raw
    .trim()
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreFilenameMatch(fileName: string, title: string, rawQuery: string): number {
  const q = rawQuery.trim().toLowerCase().replace(/\.pdf$/i, '');
  const fn = fileName.toLowerCase();
  const t = title.toLowerCase();
  if (!q) return 0;
  if (fn === `${q}.pdf`) return 100;
  if (fn.startsWith(q)) return 80;
  if (fn.includes(q)) return 60;
  const words = q.split(/\s+/).filter(Boolean);
  let score = 0;
  for (const w of words) {
    if (fn.includes(w)) score += 20;
    if (t.includes(w)) score += 8;
  }
  return score;
}

async function searchWikimediaPdfs(rawQuery: string): Promise<OnlinePdfResult[]> {
  const clean = normalizeQuery(rawQuery);
  if (!clean) return [];

  const searchUrl =
    'https://commons.wikimedia.org/w/api.php?' +
    new URLSearchParams({
      action: 'query',
      list: 'search',
      srnamespace: '6',
      srlimit: '15',
      srsearch: `filemime:application/pdf ${clean}`,
      format: 'json',
      origin: '*',
    }).toString();

  const searchRes = await fetch(searchUrl);
  if (!searchRes.ok) return [];
  const searchJson = (await searchRes.json()) as {
    query?: { search?: { title?: string }[] };
  };
  const titles = (searchJson.query?.search || [])
    .map((item) => item.title)
    .filter((t): t is string => !!t && t.toLowerCase().endsWith('.pdf'));

  if (titles.length === 0) return [];

  const infoUrl =
    'https://commons.wikimedia.org/w/api.php?' +
    new URLSearchParams({
      action: 'query',
      titles: titles.join('|'),
      prop: 'imageinfo',
      iiprop: 'url|size|mime|timestamp|user',
      format: 'json',
      origin: '*',
    }).toString();

  const infoRes = await fetch(infoUrl);
  if (!infoRes.ok) return [];
  const infoJson = (await infoRes.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          pageid?: number;
          title?: string;
          imageinfo?: {
            url?: string;
            descriptionurl?: string;
            size?: number;
            mime?: string;
            timestamp?: string;
            user?: string;
          }[];
        }
      >;
    };
  };

  const results: OnlinePdfResult[] = [];
  for (const page of Object.values(infoJson.query?.pages || {})) {
    const info = page.imageinfo?.[0];
    if (!info?.url) continue;
    if (info.mime && info.mime !== 'application/pdf') continue;

    const rawTitle = (page.title || '').replace(/^File:/i, '');
    if (!rawTitle.toLowerCase().endsWith('.pdf')) continue;

    results.push({
      id: `wm-${page.pageid || rawTitle}`,
      fileName: rawTitle,
      title: rawTitle.replace(/\.pdf$/i, '').replace(/_/g, ' '),
      source: 'wikimedia',
      sourceLabel: 'Wikimedia Commons',
      downloadUrl: info.url,
      pageUrl:
        info.descriptionurl ||
        `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title || '')}`,
      sizeBytes: info.size,
      creator: info.user,
      date: info.timestamp ? info.timestamp.slice(0, 10) : undefined,
    });
  }

  return results;
}

interface ArchiveSearchDoc {
  identifier?: string;
  title?: string | string[];
  creator?: string | string[];
  date?: string;
}

async function searchInternetArchivePdfs(
  rawQuery: string
): Promise<OnlinePdfResult[]> {
  const clean = normalizeQuery(rawQuery);
  if (!clean) return [];

  const escaped = clean.replace(/["()]/g, ' ');
  const qExpr = `(title:(${escaped}) OR identifier:(${escaped})) AND format:(Text PDF)`;
  const searchUrl =
    'https://archive.org/advancedsearch.php?' +
    new URLSearchParams({
      q: qExpr,
      rows: '10',
      page: '1',
      output: 'json',
    }).toString() +
    '&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=date';

  const res = await fetch(searchUrl);
  if (!res.ok) return [];
  const json = (await res.json()) as {
    response?: { docs?: ArchiveSearchDoc[] };
  };
  const docs = (json.response?.docs || []).slice(0, 8);
  if (docs.length === 0) return [];

  const itemResults = await Promise.all(
    docs.map(async (doc): Promise<OnlinePdfResult | null> => {
      if (!doc.identifier) return null;
      try {
        const metaRes = await fetch(
          `https://archive.org/metadata/${encodeURIComponent(doc.identifier)}/files`
        );
        if (!metaRes.ok) return null;
        const metaJson = (await metaRes.json()) as {
          result?: { name?: string; size?: string; format?: string }[];
        };
        const pdfFiles = (metaJson.result || []).filter(
          (f) => f.name && f.name.toLowerCase().endsWith('.pdf')
        );
        if (pdfFiles.length === 0) return null;

        // Prefer a PDF whose filename matches the query or isn't just _bw/_text
        pdfFiles.sort((a, b) => {
          const sa = scoreFilenameMatch(a.name || '', '', rawQuery);
          const sb = scoreFilenameMatch(b.name || '', '', rawQuery);
          return sb - sa;
        });

        const chosen = pdfFiles[0];
        const pdfName = chosen.name!;
        const titleStr = Array.isArray(doc.title)
          ? doc.title[0]
          : doc.title || pdfName;
        const creatorStr = Array.isArray(doc.creator)
          ? doc.creator[0]
          : doc.creator;
        const parsedSize = chosen.size ? parseInt(chosen.size, 10) : undefined;

        return {
          id: `ia-${doc.identifier}-${pdfName}`,
          fileName: pdfName.split('/').pop() || pdfName,
          title: titleStr || pdfName,
          source: 'archive',
          sourceLabel: 'Internet Archive',
          downloadUrl: `https://archive.org/download/${encodeURIComponent(
            doc.identifier
          )}/${pdfName.split('/').map(encodeURIComponent).join('/')}`,
          pageUrl: `https://archive.org/details/${encodeURIComponent(
            doc.identifier
          )}`,
          sizeBytes: Number.isFinite(parsedSize) ? parsedSize : undefined,
          creator: creatorStr,
          date: doc.date ? doc.date.slice(0, 10) : undefined,
        };
      } catch {
        return null;
      }
    })
  );

  return itemResults.filter((x): x is OnlinePdfResult => x !== null);
}

export async function searchOnlinePdfsByName(
  query: string,
  sources: { wikimedia: boolean; archive: boolean }
): Promise<{ results: OnlinePdfResult[]; warnings: string[] }> {
  const warnings: string[] = [];
  const tasks: Promise<OnlinePdfResult[]>[] = [];

  if (sources.wikimedia) {
    tasks.push(
      searchWikimediaPdfs(query).catch(() => {
        warnings.push('Wikimedia Commons search was unreachable.');
        return [];
      })
    );
  }

  if (sources.archive) {
    tasks.push(
      searchInternetArchivePdfs(query).catch(() => {
        warnings.push('Internet Archive search was unreachable.');
        return [];
      })
    );
  }

  const nested = await Promise.all(tasks);
  const merged = nested.flat().filter((item) =>
    item.fileName.toLowerCase().endsWith('.pdf')
  );

  merged.sort((a, b) => {
    const scoreA = scoreFilenameMatch(a.fileName, a.title, query);
    const scoreB = scoreFilenameMatch(b.fileName, b.title, query);
    return scoreB - scoreA;
  });

  return { results: merged, warnings };
}

export async function fetchRemotePdfBytes(url: string): Promise<Uint8Array> {
  if (isDesktopExecutable() && window.pdfSurgeonDesktop?.fetchUrlBytes) {
    const bytes = await window.pdfSurgeonDesktop.fetchUrlBytes(url);
    return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  }

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Unable to fetch PDF (HTTP ${res.status}).`);
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  const header = new TextDecoder().decode(bytes.subarray(0, 5));
  if (!header.startsWith('%PDF')) {
    throw new Error('Remote response was not a valid PDF binary.');
  }
  return bytes;
}
