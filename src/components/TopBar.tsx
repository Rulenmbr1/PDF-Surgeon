import React from 'react';
import {
  Download,
  FilePlus2,
  FolderOpen,
  Globe,
  HelpCircle,
  Laptop,
  LayoutTemplate,
  Redo2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface TopBarProps {
  hasDocument: boolean;
  fileName: string;
  currentPage: number;
  totalPages: number;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  isExporting: boolean;
  isInstallable: boolean;
  onOpenFileClick: () => void;
  onNewBlank: () => void;
  onOpenTemplates: () => void;
  onOpenWebSearch: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomChange: (nextZoom: number) => void;
  onExportPdf: () => void;
  onOpenPortableGuide: () => void;
  onOpenHelp: () => void;
  onTriggerInstall: () => void;
  onGoHome: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  hasDocument,
  fileName,
  currentPage,
  totalPages,
  zoom,
  canUndo,
  canRedo,
  isExporting,
  isInstallable,
  onOpenFileClick,
  onNewBlank,
  onOpenTemplates,
  onOpenWebSearch,
  onUndo,
  onRedo,
  onZoomChange,
  onExportPdf,
  onOpenPortableGuide,
  onOpenHelp,
  onTriggerInstall,
  onGoHome,
}) => {
  return (
    <header className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-6 shrink-0 select-none">
      {/* Zone 1: Brand + Active Document */}
      <div className="flex items-center gap-4 min-w-0">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left group whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md px-1 py-1"
        >
          <img
            src="./assets/aistudio/Designer__1__3b179804.png"
            alt="PDF Surgeon"
            className="w-8 h-8 object-contain rounded-md shrink-0"
          />
          <span className="text-[15px] font-bold tracking-tight text-slate-900 group-hover:text-blue-600 transition-colors">
            PDF Surgeon
          </span>
        </button>

        {hasDocument && (
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 min-w-0 border-l border-slate-200 pl-4">
            <span className="font-medium text-slate-800 truncate max-w-[200px]" title={fileName}>
              {fileName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular whitespace-nowrap shrink-0">
              Page {currentPage + 1} of {totalPages}
            </span>
          </div>
        )}
      </div>

      {/* Zone 2: Document & History Controls */}
      <div className="flex items-center gap-1.5 overflow-x-auto">
        <button
          type="button"
          onClick={onOpenFileClick}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
          title="Open local PDF file"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Open PDF</span>
        </button>

        <button
          type="button"
          onClick={onNewBlank}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
          title="Create new blank PDF"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">New Blank</span>
        </button>

        <button
          type="button"
          onClick={onOpenTemplates}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Manage & open offline templates"
        >
          <LayoutTemplate className="w-3.5 h-3.5" />
          <span>Templates</span>
        </button>

        <button
          type="button"
          onClick={onOpenWebSearch}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Search public web archives for .pdf files by filename (requires internet)"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Find PDF</span>
        </button>

        {hasDocument && (
          <>
            <div className="h-4 w-px bg-slate-200 mx-1 shrink-0" />

            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none rounded-md transition-colors whitespace-nowrap shrink-0"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Undo</span>
            </button>

            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none rounded-md transition-colors whitespace-nowrap shrink-0"
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Redo</span>
            </button>

            <div className="h-4 w-px bg-slate-200 mx-1 shrink-0 hidden sm:block" />

            <div className="hidden sm:flex items-center gap-0.5 bg-slate-100 rounded-md p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onZoomChange(Math.max(0.4, Number((zoom - 0.15).toFixed(2))))}
                className="p-1 text-slate-600 hover:text-slate-900 hover:bg-white rounded transition-colors"
                title="Zoom Out"
                aria-label="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(1)}
                className="px-2 py-0.5 text-xs font-mono-tabular font-medium text-slate-700 hover:text-slate-900 min-w-[48px] text-center"
                title="Reset zoom to 100%"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => onZoomChange(Math.min(2.5, Number((zoom + 0.15).toFixed(2))))}
                className="p-1 text-slate-600 hover:text-slate-900 hover:bg-white rounded transition-colors"
                title="Zoom In"
                aria-label="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Zone 3: Help, Portable Offline + Primary Export CTA */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenHelp}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Features guide and keyboard shortcuts"
          aria-label="Help and features guide"
        >
          <HelpCircle className="w-4 h-4" />
          <span className="hidden sm:inline">Help</span>
        </button>

        {isInstallable ? (
          <button
            type="button"
            onClick={onTriggerInstall}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
            title="Install PDF Surgeon as an offline desktop app"
          >
            <Laptop className="w-3.5 h-3.5" />
            <span>Install App</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenPortableGuide}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Offline & Windows portable packaging info"
          >
            <Laptop className="w-3.5 h-3.5" />
            <span>Portable</span>
          </button>
        )}

        {hasDocument && (
          <button
            type="button"
            onClick={onExportPdf}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Exporting...' : 'Export PDF'}</span>
          </button>
        )}
      </div>
    </header>
  );
};
