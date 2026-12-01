import React from 'react';
import { Eraser, FileCheck2, LayoutTemplate, Sparkles, X } from 'lucide-react';

interface TemplateOfferModalProps {
  isOpen: boolean;
  fileName: string;
  pageCount: number;
  onAcceptTemplateMode: () => void;
  onDeclineTemplateMode: () => void;
}

export const TemplateOfferModal: React.FC<TemplateOfferModalProps> = ({
  isOpen,
  fileName,
  pageCount,
  onAcceptTemplateMode,
  onDeclineTemplateMode,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onDeclineTemplateMode}
    >
      <div
        className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <LayoutTemplate className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900">
                Make a Template out of this PDF?
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {fileName} · {pageCount} {pageCount === 1 ? 'page' : 'pages'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDeclineTemplateMode}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs text-slate-600">
          <p className="text-slate-700 leading-relaxed">
            Switch on <strong className="text-slate-900">Template Creation Mode</strong> to turn this document into a reusable fill-in form template:
          </p>

          <div className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-lg p-3.5">
            <div className="flex items-start gap-2.5">
              <Eraser className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800">
                  Whiteout selected automatically:
                </span>{' '}
                Every area you white out automatically creates a matching-size{' '}
                <strong className="text-slate-800">Form Field</strong> right on top.
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800">
                  Auto-matches text underneath:
                </span>{' '}
                Font family, point size, bold/italic weight, alignment, and ink color are copied automatically from the PDF text you cover.
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <FileCheck2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800">
                  Skip details &amp; save to Templates:
                </span>{' '}
                You can leave field labels/descriptions blank while marking boxes, edit them anytime later, and save into the{' '}
                <code className="px-1 py-0.5 bg-slate-200/80 rounded text-[11px] font-mono-tabular">
                  Templates
                </code>{' '}
                folder when done.
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onDeclineTemplateMode}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            No, Edit Normally
          </button>
          <button
            type="button"
            onClick={onAcceptTemplateMode}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Yes, Make Template</span>
          </button>
        </div>
      </div>
    </div>
  );
};
