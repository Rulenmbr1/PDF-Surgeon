import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ClipboardList,
  ClipboardPaste,
  Eraser,
  FileInput,
  ImagePlus,
  Italic,
  MousePointer2,
  Pipette,
  Scissors,
  SlidersHorizontal,
  Type,
} from 'lucide-react';
import type {
  ActiveTextStyle,
  EditorTool,
  FontFamilyId,
  TextAlign,
} from '../types/editor';

interface ToolRibbonProps {
  activeTool: EditorTool;
  onSelectTool: (tool: EditorTool) => void;
  onInsertImageClick: () => void;
  activeStyle: ActiveTextStyle;
  onStyleChange: (patch: Partial<ActiveTextStyle>) => void;
  hasActiveSnap: boolean;
  onOpenSettings: () => void;
  formFieldCount: number;
  canPaste: boolean;
  onPaste: () => void;
  onOpenQuestionnaire: () => void;
  onSaveAsTemplate: () => void;
  templateCreationMode: boolean;
  onToggleTemplateMode: () => void;
}

const FONT_SIZE_PRESETS = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48];
const COLOR_SWATCHES = ['#0f172a', '#334155', '#2563eb', '#dc2626', '#16a34a'];

export const ToolRibbon: React.FC<ToolRibbonProps> = ({
  activeTool,
  onSelectTool,
  onInsertImageClick,
  activeStyle,
  onStyleChange,
  hasActiveSnap,
  onOpenSettings,
  formFieldCount,
  canPaste,
  onPaste,
  onOpenQuestionnaire,
  onSaveAsTemplate,
  templateCreationMode,
  onToggleTemplateMode,
}) => {
  const toolBtnClass = (tool: EditorTool) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      activeTool === tool
        ? 'bg-blue-600 text-white shadow-xs'
        : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <div className="h-12 bg-slate-50 border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0 overflow-x-auto select-none">
      {/* Left: Editing Tools */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onSelectTool('select')}
          className={toolBtnClass('select')}
          title="Select, drag, and resize objects (V)"
        >
          <MousePointer2 className="w-3.5 h-3.5" />
          <span>Select</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTool('cutout')}
          className={toolBtnClass('cutout')}
          title="Drag a box around text or images to cut, move, delete, or copy without background (X)"
        >
          <Scissors className="w-3.5 h-3.5" />
          <span>Cut / Move</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTool('whiteout')}
          className={toolBtnClass('whiteout')}
          title="Draw or place Whiteout box (W)"
        >
          <Eraser className="w-3.5 h-3.5" />
          <span>Whiteout</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTool('text')}
          className={toolBtnClass('text')}
          title="Insert editable Text box (T)"
        >
          <Type className="w-3.5 h-3.5" />
          <span>Text</span>
        </button>

        <button
          type="button"
          onClick={onInsertImageClick}
          className={toolBtnClass('image')}
          title="Insert PNG, JPG, or WebP image from device"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>Image</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTool('formField')}
          className={toolBtnClass('formField')}
          title="Insert user-defined Form Field for templates & questionnaires (F)"
        >
          <FileInput className="w-3.5 h-3.5" />
          <span>Form Field</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTool('eyedropper')}
          className={toolBtnClass('eyedropper')}
          title="Click any existing text in the PDF to detect & match its exact font, size, and color (I)"
        >
          <Pipette className="w-3.5 h-3.5" />
          <span>Match Font</span>
        </button>
      </div>

      {/* Middle: Typography & Style Formatting */}
      <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3 shrink-0">
        <select
          aria-label="Font Family"
          value={activeStyle.fontFamily}
          onChange={(e) => onStyleChange({ fontFamily: e.target.value as FontFamilyId })}
          className="h-7 px-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="helvetica">Helvetica / Sans</option>
          <option value="times">Times New Roman</option>
          <option value="courier">Courier Mono</option>
        </select>

        <select
          aria-label="Font Size"
          value={FONT_SIZE_PRESETS.includes(activeStyle.fontSize) ? activeStyle.fontSize : 'custom'}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            if (!Number.isNaN(val)) onStyleChange({ fontSize: val });
          }}
          className="h-7 w-[68px] px-1.5 text-xs font-mono-tabular font-medium text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          {!FONT_SIZE_PRESETS.includes(activeStyle.fontSize) && (
            <option value="custom">{activeStyle.fontSize}pt</option>
          )}
          {FONT_SIZE_PRESETS.map((sz) => (
            <option key={sz} value={sz}>
              {sz}pt
            </option>
          ))}
        </select>

        <div className="flex items-center bg-white border border-slate-200 rounded-md p-0.5">
          <button
            type="button"
            onClick={() => onStyleChange({ bold: !activeStyle.bold })}
            className={`p-1 rounded transition-colors ${
              activeStyle.bold
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            title="Bold"
            aria-label="Bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onStyleChange({ italic: !activeStyle.italic })}
            className={`p-1 rounded transition-colors ${
              activeStyle.italic
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            title="Italic"
            aria-label="Italic"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center bg-white border border-slate-200 rounded-md p-0.5">
          {(['left', 'center', 'right'] as TextAlign[]).map((align) => {
            const Icon =
              align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
            return (
              <button
                key={align}
                type="button"
                onClick={() => onStyleChange({ align })}
                className={`p-1 rounded transition-colors ${
                  activeStyle.align === align
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
                title={`Align ${align}`}
                aria-label={`Align ${align}`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        {/* Color Swatches + Custom Color Picker */}
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md px-1.5 h-7">
          {COLOR_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => onStyleChange({ color: hex })}
              className={`w-3.5 h-3.5 rounded-sm border transition-transform ${
                activeStyle.color.toLowerCase() === hex
                  ? 'border-blue-600 scale-110 ring-1 ring-blue-600'
                  : 'border-slate-300'
              }`}
              style={{ backgroundColor: hex }}
              title={`Color ${hex}`}
              aria-label={`Set color ${hex}`}
            />
          ))}
          <label
            className="relative w-4 h-4 rounded-sm overflow-hidden border border-slate-300 cursor-pointer ml-0.5"
            title="Pick custom ink color"
          >
            <input
              type="color"
              value={activeStyle.color}
              onChange={(e) => onStyleChange({ color: e.target.value })}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
            <span
              className="block w-full h-full"
              style={{
                background:
                  'conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ef4444)',
              }}
            />
          </label>
        </div>
      </div>

      {/* Right: Paste, Grid Snap & Template Questionnaire Actions */}
      <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3 shrink-0">
        {canPaste && (
          <button
            type="button"
            onClick={onPaste}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Paste copied cutout or layer (Ctrl+V)"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Paste</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            hasActiveSnap
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
          }`}
          title="Alignment guidelines and snap settings"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Settings</span>
        </button>

        <button
          type="button"
          onClick={onToggleTemplateMode}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            templateCreationMode
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
          }`}
          title="Toggle Template Creation Mode (Whiteout auto-creates matched Form Fields)"
        >
          <span>{templateCreationMode ? 'Template Mode: ON' : 'Template Mode'}</span>
        </button>

        <button
          type="button"
          onClick={onSaveAsTemplate}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Save current layout & form fields into Templates folder"
        >
          <span>Save Template</span>
        </button>

        {formFieldCount > 0 && (
          <button
            type="button"
            onClick={onOpenQuestionnaire}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Open worksheet with blank input boxes to fill form fields"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Worksheet ({formFieldCount})</span>
          </button>
        )}
      </div>
    </div>
  );
};
