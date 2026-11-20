import React from 'react';
import { SlidersHorizontal, X } from 'lucide-react';

interface EditorSettingsModalProps {
  isOpen: boolean;
  showAlignmentGuides: boolean;
  snapToGuides: boolean;
  snapToGrid: boolean;
  onChangeShowAlignmentGuides: (val: boolean) => void;
  onChangeSnapToGuides: (val: boolean) => void;
  onChangeSnapToGrid: (val: boolean) => void;
  onClose: () => void;
}

export const EditorSettingsModal: React.FC<EditorSettingsModalProps> = ({
  isOpen,
  showAlignmentGuides,
  snapToGuides,
  snapToGrid,
  onChangeShowAlignmentGuides,
  onChangeSnapToGuides,
  onChangeSnapToGrid,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              Editor Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">
              Positioning &amp; Alignment
            </h3>

            <label className="flex items-start justify-between gap-4 p-3 rounded-lg border border-slate-200 bg-slate-50/60 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Show Text Alignment Guidelines
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  Display guide lines aligned with PDF text and other layers while dragging, without forcing snap.
                </p>
              </div>
              <input
                type="checkbox"
                checked={showAlignmentGuides}
                onChange={(e) => onChangeShowAlignmentGuides(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded accent-blue-600 shrink-0"
              />
            </label>

            <label className="flex items-start justify-between gap-4 p-3 rounded-lg border border-slate-200 bg-slate-50/60 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Snap to Alignment Guidelines
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  When enabled, dragged items magnetically snap onto nearby text and layer guide lines. Keep off for completely free placement.
                </p>
              </div>
              <input
                type="checkbox"
                checked={snapToGuides}
                onChange={(e) => onChangeSnapToGuides(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded accent-blue-600 shrink-0"
              />
            </label>

            <label className="flex items-start justify-between gap-4 p-3 rounded-lg border border-slate-200 bg-slate-50/60 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  Snap to 4pt Grid
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  Display a subtle page grid and snap positions and sizes to 4pt increments.
                </p>
              </div>
              <input
                type="checkbox"
                checked={snapToGrid}
                onChange={(e) => onChangeSnapToGrid(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded accent-blue-600 shrink-0"
              />
            </label>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
