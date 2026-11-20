import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  FilePlus,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  Pipette,
  Trash2,
  Type,
} from 'lucide-react';
import type {
  ActiveTextStyle,
  DetectedFontStyle,
  RenderedPageData,
} from '../types/editor';
import { formatFontFamilyName } from '../utils/pdfEngine';

interface LeftSidebarProps {
  pages: RenderedPageData[];
  currentPageIndex: number;
  detectedStyles: DetectedFontStyle[];
  activeStyle: ActiveTextStyle;
  onSelectPage: (index: number) => void;
  onAddBlankPage: () => void;
  onDuplicatePage: (index: number) => void;
  onDeletePage: (index: number) => void;
  onApplyDetectedStyle: (style: DetectedFontStyle) => void;
  onActivateEyedropper: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  pages,
  currentPageIndex,
  detectedStyles,
  activeStyle,
  onSelectPage,
  onAddBlankPage,
  onDuplicatePage,
  onDeletePage,
  onApplyDetectedStyle,
  onActivateEyedropper,
}) => {
  const [tab, setTab] = useState<'pages' | 'fonts'>('pages');
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);

  if (isCollapsed) {
    return (
      <aside className="w-10 bg-white border-r border-slate-200 flex flex-col items-center py-2 gap-2 shrink-0 select-none">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
          title="Expand Pages & Fonts panel"
          aria-label="Expand left sidebar"
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>

        <div className="w-5 h-px bg-slate-200" />

        <button
          type="button"
          onClick={() => {
            setTab('pages');
            setIsCollapsed(false);
          }}
          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
            tab === 'pages'
              ? 'text-blue-600 bg-blue-50'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
          }`}
          title={`Pages (${pages.length})`}
          aria-label="Open Pages panel"
        >
          <FileText className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            setTab('fonts');
            setIsCollapsed(false);
          }}
          className={`p-1.5 rounded-md transition-colors cursor-pointer ${
            tab === 'fonts'
              ? 'text-blue-600 bg-blue-50'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
          }`}
          title={`Detected Fonts (${detectedStyles.length})`}
          aria-label="Open Fonts panel"
        >
          <Type className="w-4 h-4" />
        </button>

        {pages.length > 1 && (
          <div className="mt-auto flex flex-col items-center gap-1 pb-1">
            <button
              type="button"
              disabled={currentPageIndex === 0}
              onClick={() => onSelectPage(Math.max(0, currentPageIndex - 1))}
              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 rounded cursor-pointer"
              title="Previous page"
              aria-label="Previous page"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono-tabular font-medium text-slate-600">
              {currentPageIndex + 1}/{pages.length}
            </span>
            <button
              type="button"
              disabled={currentPageIndex >= pages.length - 1}
              onClick={() =>
                onSelectPage(Math.min(pages.length - 1, currentPageIndex + 1))
              }
              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 rounded cursor-pointer"
              title="Next page"
              aria-label="Next page"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside className="w-[228px] bg-white border-r border-slate-200 flex flex-col shrink-0 select-none">
      {/* Segmented Tab Bar + Collapse Button */}
      <div className="p-2 border-b border-slate-200 flex items-center gap-1.5">
        <div className="flex-1 grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('pages')}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              tab === 'pages'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pages ({pages.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('fonts')}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              tab === 'fonts'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Fonts ({detectedStyles.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIsCollapsed(true)}
          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors shrink-0 cursor-pointer"
          title="Collapse sidebar"
          aria-label="Collapse left sidebar"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {tab === 'pages' ? (
        <>
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {pages.map((page, idx) => {
              const isActive = idx === currentPageIndex;
              return (
                <div
                  key={idx}
                  className={`group relative rounded-lg border p-2 transition-colors ${
                    isActive
                      ? 'border-blue-600 bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPage(idx)}
                    className="w-full text-left focus:outline-none cursor-pointer"
                  >
                    <div className="w-full bg-slate-100 rounded border border-slate-200 overflow-hidden aspect-[8.5/11] flex items-center justify-center">
                      <img
                        src={page.imageDataUrl}
                        alt={`Page ${idx + 1}`}
                        className="w-full h-full object-contain bg-white"
                      />
                    </div>
                  </button>

                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-[11px] font-mono-tabular font-medium text-slate-600">
                      Page {idx + 1}
                    </span>
                    <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => onDuplicatePage(idx)}
                        className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded"
                        title="Duplicate page"
                        aria-label={`Duplicate page ${idx + 1}`}
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {pages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeletePage(idx)}
                          className="p-1 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Delete page"
                          aria-label={`Delete page ${idx + 1}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-2.5 border-t border-slate-200">
            <button
              type="button"
              onClick={onAddBlankPage}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
            >
              <FilePlus className="w-3.5 h-3.5" />
              <span>Add Blank Page</span>
            </button>
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
            <p className="text-[11px] leading-relaxed text-slate-600">
              Click any detected style below to match it, or use the{' '}
              <strong className="font-semibold text-slate-800">Match Font</strong>{' '}
              eyedropper directly on the page.
            </p>
            <button
              type="button"
              onClick={onActivateEyedropper}
              className="mt-2 w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors cursor-pointer"
            >
              <Pipette className="w-3.5 h-3.5" />
              <span>Pick Style from Page</span>
            </button>
          </div>

          {detectedStyles.length === 0 ? (
            <div className="text-center py-8 px-2 text-xs text-slate-500">
              No embedded text detected yet on this document (e.g. blank or scanned PDF).
            </div>
          ) : (
            <div className="space-y-1.5">
              {detectedStyles.map((style) => {
                const isSelected =
                  activeStyle.fontFamily === style.fontFamily &&
                  activeStyle.fontSize === style.fontSize &&
                  activeStyle.bold === style.bold &&
                  activeStyle.italic === style.italic &&
                  activeStyle.color.toLowerCase() === style.color.toLowerCase();

                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => onApplyDetectedStyle(style)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {formatFontFamilyName(style.fontFamily)}
                        {style.bold ? ' Bold' : ''}
                        {style.italic ? ' Italic' : ''}
                      </span>
                      <span className="text-[11px] font-mono-tabular font-semibold text-blue-700 shrink-0">
                        {style.fontSize}pt
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate italic">
                        "{style.sampleText || 'Sample'}"
                      </span>
                      <span
                        className="w-3 h-3 rounded-sm border border-slate-300 shrink-0"
                        style={{ backgroundColor: style.color }}
                        title={`Ink color ${style.color}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
