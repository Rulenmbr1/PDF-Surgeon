import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  HardDriveDownload,
  Loader2,
  Search,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  fetchRemotePdfBytes,
  formatBytes,
  searchOnlinePdfsByName,
  type OnlinePdfResult,
} from '../utils/pdfSearch';
import {
  deleteSavedRootFile,
  isDesktopExecutable,
  openAppRootDirectory,
  savePdfToOutput,
} from '../utils/storage';

interface WebPdfSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenPdfBytes: (bytes: Uint8Array, fileName: string) => Promise<void>;
  onDiscardLoadedPdfIfMatches: (fileName: string) => void;
  onNotify: (msg: string) => void;
}

export const WebPdfSearchModal: React.FC<WebPdfSearchModalProps> = ({
  isOpen,
  onClose,
  onOpenPdfBytes,
  onDiscardLoadedPdfIfMatches,
  onNotify,
}) => {
  const [query, setQuery] = useState('');
  const [useArchive, setUseArchive] = useState(true);
  const [useWikimedia, setUseWikimedia] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<OnlinePdfResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savedFilesById, setSavedFilesById] = useState<Record<string, string>>({});
  const [openedTempIds, setOpenedTempIds] = useState<Record<string, boolean>>({});
  const tempBytesCacheRef = useRef<Record<string, Uint8Array>>({});

  if (!isOpen) return null;

  const isDesktop = isDesktopExecutable();

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    if (!useArchive && !useWikimedia) {
      setErrorMsg('Select at least one public PDF repository to search.');
      return;
    }

    setIsSearching(true);
    setErrorMsg(null);
    setHasSearched(true);

    try {
      const { results: found, warnings } = await searchOnlinePdfsByName(query, {
        archive: useArchive,
        wikimedia: useWikimedia,
      });
      setResults(found);
      if (warnings.length > 0 && found.length === 0) {
        setErrorMsg(warnings.join(' '));
      } else if (warnings.length > 0) {
        setErrorMsg(warnings.join(' '));
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to reach online PDF search.';
      setErrorMsg(msg);
    } finally {
      setIsSearching(false);
    }
  };

  const getPdfBytes = async (item: OnlinePdfResult): Promise<Uint8Array> => {
    const cached = tempBytesCacheRef.current[item.id];
    if (cached) return cached;
    const bytes = await fetchRemotePdfBytes(item.downloadUrl);
    tempBytesCacheRef.current[item.id] = bytes;
    return bytes;
  };

  const handleOpenTemp = async (item: OnlinePdfResult) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const bytes = await getPdfBytes(item);
      setOpenedTempIds((prev) => ({ ...prev, [item.id]: true }));
      await onOpenPdfBytes(bytes, item.fileName);
      onNotify(`Opened "${item.fileName}" in temporary memory (not saved to disk yet)`);
      onClose();
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Failed to fetch PDF.';
      const corsHint =
        !isDesktop && raw.toLowerCase().includes('fetch')
          ? ' Browser security (CORS) blocked direct download from this host in web mode — use the direct link or run PDF Surgeon as a .exe.'
          : '';
      setErrorMsg(`${raw}${corsHint}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveToDrive = async (item: OnlinePdfResult) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const bytes = await getPdfBytes(item);
      const res = await savePdfToOutput(bytes, item.fileName);
      setSavedFilesById((prev) => ({ ...prev, [item.id]: res.fileName }));
      if (res.mode === 'root') {
        onNotify(`Saved "${res.fileName}" to app root folder`);
      } else {
        onNotify(`Saved "${res.fileName}" to your Downloads folder`);
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Failed to save PDF.';
      const corsHint =
        !isDesktop && raw.toLowerCase().includes('fetch')
          ? ' Browser security (CORS) blocked direct download from this host in web mode — use the direct link or run PDF Surgeon as a .exe.'
          : '';
      setErrorMsg(`${raw}${corsHint}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOrDiscard = async (item: OnlinePdfResult) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const savedFileName = savedFilesById[item.id];
      if (savedFileName && isDesktop) {
        await deleteSavedRootFile(savedFileName);
        onNotify(`Deleted "${savedFileName}" from hard drive`);
      } else {
        onNotify(`Discarded "${item.fileName}" from memory`);
      }

      delete tempBytesCacheRef.current[item.id];
      setSavedFilesById((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setOpenedTempIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setResults((prev) => prev.filter((r) => r.id !== item.id));
      onDiscardLoadedPdfIfMatches(item.fileName);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to delete file.';
      setErrorMsg(msg);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-blue-600 shrink-0" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Online PDF Finder (By Filename)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Searches public web document archives strictly for <code className="font-mono-tabular">.pdf</code> files. Preview in memory, then choose whether to save to disk or delete.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
            aria-label="Close online PDF search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scope Notice */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span>
            Requires internet when searching. Searches public open-web PDF repositories (does not access private login-gated databases or darknet <code className="font-mono-tabular">.onion</code> services).
          </span>
          {isDesktop && (
            <button
              type="button"
              onClick={() => openAppRootDirectory()}
              className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 font-medium shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Open App Folder</span>
            </button>
          )}
        </div>

        {/* Search Bar & Repository Filters */}
        <form onSubmit={handleSearch} className="px-5 py-3.5 border-b border-slate-200 space-y-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Enter PDF filename or name (e.g. work_order.pdf, invoice, w9, lease)"
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                autoFocus
              />
            </div>
            <button
              type="submit"
              disabled={isSearching || !query.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Searching...</span>
                </>
              ) : (
                <>
                  <Search className="w-3.5 h-3.5" />
                  <span>Find PDFs</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
            <span className="text-[11px] font-medium text-slate-500">Sources:</span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={useArchive}
                onChange={(e) => setUseArchive(e.target.checked)}
                className="rounded accent-blue-600"
              />
              <span>Internet Archive (.pdf)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={useWikimedia}
                onChange={(e) => setUseWikimedia(e.target.checked)}
                className="rounded accent-blue-600"
              />
              <span>Wikimedia Commons (.pdf)</span>
            </label>
          </div>
        </form>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <WifiOff className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!hasSearched ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg px-4">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-medium text-slate-700">
                Search strictly for downloadable <code className="font-mono-tabular">.pdf</code> files by name
              </p>
              <p className="mt-1 text-[11px] text-slate-500 max-w-md mx-auto">
                Opening a PDF keeps it in temporary memory only until you explicitly click Save to Hard Drive—or click Delete to discard it or remove a saved file from disk.
              </p>
            </div>
          ) : isSearching ? (
            <div className="py-12 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
              <span>Querying public PDF archives for &quot;{query}&quot;...</span>
            </div>
          ) : results.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
              No matching <code className="font-mono-tabular">.pdf</code> files found for &quot;{query}&quot;. Try a shorter filename or keyword.
            </div>
          ) : (
            <div className="space-y-2.5">
              {results.map((item) => {
                const isBusy = busyId === item.id;
                const savedFileName = savedFilesById[item.id];
                const isOpenedTemp = !!openedTempIds[item.id];

                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <span className="text-xs font-semibold font-mono-tabular text-slate-900 truncate" title={item.fileName}>
                          {item.fileName}
                        </span>
                        {savedFileName && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" />
                            Saved
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-700 truncate" title={item.title}>
                        {item.title}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span>{item.sourceLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{formatBytes(item.sizeBytes)}</span>
                        {item.creator && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[180px]">{item.creator}</span>
                          </>
                        )}
                        {item.date && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">{item.date}</span>
                          </>
                        )}
                        {isOpenedTemp && !savedFileName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-600 font-medium">In memory</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleOpenTemp(item)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                        title="Open in PDF Surgeon temporary memory without saving to hard drive"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <FileText className="w-3.5 h-3.5" />
                        )}
                        <span>Open Temp</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveToDrive(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                        title={
                          isDesktop
                            ? 'Save PDF directly to application root folder on hard drive'
                            : 'Download PDF to your hard drive'
                        }
                      >
                        <HardDriveDownload className="w-3.5 h-3.5" />
                        <span>{savedFileName ? 'Saved' : 'Save to Drive'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteOrDiscard(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                        title={
                          savedFileName && isDesktop
                            ? 'Delete saved PDF from hard drive and clear result'
                            : 'Discard from memory and remove from results'
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{savedFileName && isDesktop ? 'Delete File' : 'Delete'}</span>
                      </button>

                      <a
                        href={item.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md"
                        title="Open original PDF link"
                        aria-label="Open original PDF link"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
