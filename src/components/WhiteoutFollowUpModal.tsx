import React from 'react';
import { Check, Eraser, FileInput, Type, X } from 'lucide-react';

export interface WhiteoutFollowUpTarget {
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface WhiteoutFollowUpModalProps {
  target: WhiteoutFollowUpTarget | null;
  onAddFormField: () => void;
  onAddTextBox: () => void;
  onDismiss: () => void;
}

export const WhiteoutFollowUpModal: React.FC<WhiteoutFollowUpModalProps> = ({
  target,
  onAddFormField,
  onAddTextBox,
  onDismiss,
}) => {
  if (!target) return null;

  const wLabel = Number(target.width.toFixed(1));
  const hLabel = Number(target.height.toFixed(1));

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-200/80 text-slate-700 flex items-center justify-center">
              <Eraser className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Add a Form Field or Text Box?
              </h2>
              <p className="text-[11px] text-slate-500">
                Whited-out area: {wLabel} × {hLabel} pt
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
            title="Dismiss (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Do you need a <strong className="text-slate-800">Form Field</strong> or{' '}
            <strong className="text-slate-800">Text Box</strong> over this whited-out area?
            If yes, it will match the exact whiteout dimensions by default, and you can move or
            resize it freely.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onAddFormField}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100/80 hover:border-amber-300 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-amber-800 font-semibold text-xs">
                <FileInput className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Yes, Form Field</span>
              </div>
              <span className="text-[11px] text-amber-900/75 leading-snug">
                Places a fillable field at {wLabel} × {hLabel} pt on top.
              </span>
            </button>

            <button
              type="button"
              onClick={onAddTextBox}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/80 hover:border-blue-300 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-blue-800 font-semibold text-xs">
                <Type className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Yes, Text Box</span>
              </div>
              <span className="text-[11px] text-blue-900/75 leading-snug">
                Places an editable text box at {wLabel} × {hLabel} pt on top.
              </span>
            </button>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 text-slate-500" />
            <span>No, Leave Whited Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
