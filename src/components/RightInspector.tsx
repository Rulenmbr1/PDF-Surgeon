import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Bold,
  ClipboardList,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  FileInput,
  Image as ImageIcon,
  Italic,
  Layers,
  Link2,
  Lock,
  Pipette,
  Trash2,
  Type,
  Unlink2,
  Unlock,
} from 'lucide-react';
import type {
  DetectedFontStyle,
  FontFamilyId,
  FormFieldElement,
  FormFieldType,
  PageElement,
  TextElement,
} from '../types/editor';
import { formatFontFamilyName, getCssFontFamily } from '../utils/pdfEngine';

interface RightInspectorProps {
  elements: PageElement[]; // All elements across pages (in Z-order bottom->top)
  currentPageIndex: number;
  pageWidthPt: number;
  pageHeightPt: number;
  selectedId: string | null;
  formValues: Record<string, string>;
  detectedStyles: DetectedFontStyle[];
  isEyedropperActive: boolean;
  onSelectElement: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<PageElement>, commitHistory?: boolean) => void;
  onDeleteElement: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onLinkFormField: (id: string, targetFieldKey: string | null) => void;
  onReorderLayer: (
    id: string,
    direction: 'up' | 'down' | 'front' | 'back'
  ) => void;
  onMoveLayerToTarget: (dragId: string, targetId: string) => void;
  onReplaceImageClick: (id: string) => void;
  onUpdateFormValue: (fieldKey: string, value: string) => void;
  onOpenQuestionnaire: () => void;
  onActivateEyedropper: () => void;
  onApplyDetectedStyle: (style: DetectedFontStyle) => void;
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  elements,
  currentPageIndex,
  pageWidthPt,
  pageHeightPt,
  selectedId,
  formValues,
  detectedStyles,
  isEyedropperActive,
  onSelectElement,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onLinkFormField,
  onReorderLayer,
  onMoveLayerToTarget,
  onReplaceImageClick,
  onUpdateFormValue,
  onOpenQuestionnaire,
  onActivateEyedropper,
  onApplyDetectedStyle,
}) => {
  const [dragLayerId, setDragLayerId] = useState<string | null>(null);

  const pageElements = elements.filter((el) => el.pageIndex === currentPageIndex);
  // Show Front-to-Back in UI (top row = highest Z-index)
  const displayLayers = [...pageElements].reverse();
  const selectedElement = pageElements.find((el) => el.id === selectedId) || null;
  const totalFormFields = elements.filter((el) => el.type === 'formField').length;

  const getLayerIcon = (el: PageElement) => {
    switch (el.type) {
      case 'whiteout':
        return <Eraser className="w-3.5 h-3.5 text-slate-600" />;
      case 'text':
        return <Type className="w-3.5 h-3.5 text-blue-600" />;
      case 'image':
        return <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />;
      case 'formField':
        return <FileInput className="w-3.5 h-3.5 text-amber-600" />;
    }
  };

  const formatCompactStyle = (el: TextElement | FormFieldElement) => {
    const parts = [`${el.fontSize}pt`];
    if (el.bold) parts.push('Bold');
    if (el.italic) parts.push('Italic');
    return parts.join(' ');
  };

  const getLayerSubtitle = (el: PageElement) => {
    if (el.type === 'text') return el.text.trim().slice(0, 26) || 'Empty text';
    if (el.type === 'formField') {
      return `${el.questionLabel || el.fieldKey} · ${formatCompactStyle(el)}`;
    }
    if (el.type === 'whiteout') return `Whiteout · ${Math.round(el.width)}×${Math.round(el.height)}`;
    return `Image · ${Math.round(el.width)}×${Math.round(el.height)}`;
  };

  const renderStyleMatcher = (
    el: TextElement | FormFieldElement,
    previewText: string,
    isLinkedFieldSpot = false
  ) => (
    <div className="pt-2.5 mt-1 border-t border-slate-200 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-semibold text-slate-800 block">
            {el.type === 'formField' ? "This Spot's Text Format" : 'Output Style (Match Sample)'}
          </span>
          {el.type === 'formField' && isLinkedFieldSpot && (
            <span className="text-[10px] text-slate-500 block">
              Independent per copy — only the value is shared
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onActivateEyedropper}
          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
            isEyedropperActive
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
          }`}
          title="Click any text on the PDF page to match its font, size, and color"
        >
          <Pipette className="w-3 h-3" />
          <span>{isEyedropperActive ? 'Click Page Text...' : 'Pick Sample'}</span>
        </button>
      </div>

      {detectedStyles.length > 0 && (
        <div>
          <label className="block text-[10px] font-medium text-slate-500 mb-1">
            Match Document Sample
          </label>
          <select
            aria-label="Match Document Sample"
            value={
              detectedStyles.find(
                (s) =>
                  s.fontFamily === el.fontFamily &&
                  s.fontSize === el.fontSize &&
                  s.bold === el.bold &&
                  s.italic === el.italic &&
                  s.color.toLowerCase() === el.color.toLowerCase()
              )?.id || ''
            }
            onChange={(e) => {
              const found = detectedStyles.find((s) => s.id === e.target.value);
              if (found) onApplyDetectedStyle(found);
            }}
            className="w-full px-2 py-1.5 text-[11px] bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="" disabled>
              Choose a sample from PDF...
            </option>
            {detectedStyles.map((s) => (
              <option key={s.id} value={s.id}>
                {formatFontFamilyName(s.fontFamily)}
                {s.bold ? ' Bold' : ''}
                {s.italic ? ' Italic' : ''} · {s.fontSize}pt — &quot;
                {s.sampleText.slice(0, 18)}&quot;
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-[1fr_64px] gap-1.5">
        <select
          aria-label="Output Font Family"
          value={el.fontFamily}
          onChange={(e) =>
            onUpdateElement(el.id, {
              fontFamily: e.target.value as FontFamilyId,
            })
          }
          className="px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="helvetica">Helvetica</option>
          <option value="times">Times New Roman</option>
          <option value="courier">Courier</option>
        </select>

        <div className="flex items-center border border-slate-200 rounded-md px-1.5 py-1 bg-white">
          <input
            type="number"
            min={6}
            max={96}
            step={0.5}
            aria-label="Output Font Size"
            value={el.fontSize}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v) && v >= 6 && v <= 96) {
                onUpdateElement(el.id, { fontSize: v });
              }
            }}
            className="w-full text-[11px] font-mono-tabular text-right text-slate-900 focus:outline-none"
          />
          <span className="text-[10px] text-slate-400 ml-0.5">pt</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onUpdateElement(el.id, { bold: !el.bold })}
            className={`p-1.5 rounded border text-xs cursor-pointer ${
              el.bold
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
            title="Bold"
            aria-label="Output Bold"
          >
            <Bold className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateElement(el.id, { italic: !el.italic })}
            className={`p-1.5 rounded border text-xs cursor-pointer ${
              el.italic
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
            title="Italic"
            aria-label="Output Italic"
          >
            <Italic className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center gap-0.5 border border-slate-200 rounded bg-white p-0.5">
          {(['left', 'center', 'right'] as const).map((alignVal) => {
            const Icon =
              alignVal === 'left'
                ? AlignLeft
                : alignVal === 'center'
                  ? AlignCenter
                  : AlignRight;
            return (
              <button
                key={alignVal}
                type="button"
                onClick={() => onUpdateElement(el.id, { align: alignVal })}
                className={`p-1 rounded cursor-pointer ${
                  el.align === alignVal
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
                title={`Align ${alignVal}`}
                aria-label={`Output Align ${alignVal}`}
              >
                <Icon className="w-3 h-3" />
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
          <input
            type="color"
            aria-label="Output Color"
            value={el.color}
            onChange={(e) => onUpdateElement(el.id, { color: e.target.value })}
            className="w-6 h-6 p-0 border border-slate-300 rounded cursor-pointer"
            title={`Color ${el.color.toUpperCase()}`}
          />
        </label>
      </div>

      <div className="p-2 rounded-md border border-slate-200 bg-slate-50">
        <div className="text-[10px] text-slate-400 mb-1">Output Preview</div>
        <div
          className="truncate"
          style={{
            fontFamily: getCssFontFamily(el.fontFamily),
            fontSize: `${Math.min(20, el.fontSize)}px`,
            fontWeight: el.bold ? 700 : 400,
            fontStyle: el.italic ? 'italic' : 'normal',
            color: el.color,
          }}
        >
          {previewText}
        </div>
      </div>
    </div>
  );

  return (
    <aside className="w-[292px] bg-white border-l border-slate-200 flex flex-col shrink-0 select-none">
      {/* Top Half: Layer Editor */}
      <div className="flex flex-col border-b border-slate-200 h-[48%] min-h-[220px]">
        <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-slate-600" />
            <h2 className="text-xs font-semibold text-slate-900">
              Layers (Top to Bottom)
            </h2>
          </div>
          <span className="text-[11px] font-mono-tabular text-slate-500">
            {pageElements.length}
          </span>
        </div>

        {/* Selected Layer Z-Order Quick Bar */}
        {selectedElement && (
          <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-1">
            <span className="text-[11px] text-slate-500">Stack Order</span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => onReorderLayer(selectedElement.id, 'front')}
                className="p-1 text-slate-600 hover:text-slate-900 hover:bg-white rounded"
                title="Bring to Front"
                aria-label="Bring to Front"
              >
                <ArrowUpToLine className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onReorderLayer(selectedElement.id, 'up')}
                className="p-1 text-slate-600 hover:text-slate-900 hover:bg-white rounded"
                title="Move Up (Forward)"
                aria-label="Move Up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onReorderLayer(selectedElement.id, 'down')}
                className="p-1 text-slate-600 hover:text-slate-900 hover:bg-white rounded"
                title="Move Down (Backward)"
                aria-label="Move Down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onReorderLayer(selectedElement.id, 'back')}
                className="p-1 text-slate-600 hover:text-slate-900 hover:bg-white rounded"
                title="Send to Back"
                aria-label="Send to Back"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {displayLayers.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-6">
              <p className="text-xs font-medium text-slate-600">No layers on this page</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Add a Whiteout, Text, Image, or Form Field from the toolbar to arrange layers.
              </p>
            </div>
          ) : (
            displayLayers.map((el, displayIdx) => {
              const isSelected = el.id === selectedId;
              return (
                <div
                  key={el.id}
                  draggable
                  onDragStart={() => setDragLayerId(el.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragLayerId && dragLayerId !== el.id) {
                      onMoveLayerToTarget(dragLayerId, el.id);
                    }
                    setDragLayerId(null);
                  }}
                  onClick={() => onSelectElement(el.id)}
                  className={`group flex items-center gap-2 px-2 py-1.5 rounded-md border text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                      : 'border-transparent hover:bg-slate-100 text-slate-700'
                  } ${!el.visible ? 'opacity-50' : ''}`}
                >
                  <span className="shrink-0">{getLayerIcon(el)}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate text-[12px]">
                      {el.name}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {getLayerSubtitle(el)}
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={displayIdx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorderLayer(el.id, 'up');
                      }}
                      className="p-1 text-slate-400 hover:text-slate-900 disabled:opacity-25 rounded"
                      title="Move layer above"
                      aria-label="Move layer up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={displayIdx === displayLayers.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorderLayer(el.id, 'down');
                      }}
                      className="p-1 text-slate-400 hover:text-slate-900 disabled:opacity-25 rounded"
                      title="Move layer below"
                      aria-label="Move layer down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateElement(el.id, { visible: !el.visible });
                      }}
                      className="p-1 text-slate-400 hover:text-slate-900 rounded"
                      title={el.visible ? 'Hide layer' : 'Show layer'}
                      aria-label={el.visible ? 'Hide layer' : 'Show layer'}
                    >
                      {el.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateElement(el.id, { locked: !el.locked });
                      }}
                      className="p-1 text-slate-400 hover:text-slate-900 rounded"
                      title={el.locked ? 'Unlock layer' : 'Lock layer'}
                      aria-label={el.locked ? 'Unlock layer' : 'Lock layer'}
                    >
                      {el.locked ? <Lock className="w-3 h-3 text-amber-600" /> : <Unlock className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteElement(el.id);
                      }}
                      className="p-1 text-slate-400 hover:text-red-600 rounded"
                      title="Delete layer"
                      aria-label="Delete layer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Half: Selected Element Properties */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {!selectedElement ? (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">Page Properties</h3>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                <div>
                  <span className="text-slate-500 block text-[11px]">Width</span>
                  <span className="font-mono-tabular font-medium text-slate-900">
                    {Math.round(pageWidthPt)} pt
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Height</span>
                  <span className="font-mono-tabular font-medium text-slate-900">
                    {Math.round(pageHeightPt)} pt
                  </span>
                </div>
              </div>
            </div>

            {totalFormFields > 0 && (
              <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-3 space-y-2">
                <div className="text-xs font-semibold text-slate-900">
                  Template Form Ready
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  This document has {totalFormFields} questionnaire fields. Launch the questionnaire to fill them all automatically.
                </p>
                <button
                  type="button"
                  onClick={onOpenQuestionnaire}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span>Open Questionnaire</span>
                </button>
              </div>
            )}

            <div className="text-[11px] text-slate-500 space-y-1.5 pt-1 border-t border-slate-100">
              <p className="font-medium text-slate-700">Shortcuts</p>
              <div className="flex justify-between">
                <span>Undo / Redo</span>
                <span className="font-mono-tabular">Ctrl+Z / Ctrl+Y</span>
              </div>
              <div className="flex justify-between">
                <span>Nudge Selection</span>
                <span className="font-mono-tabular">Arrow Keys</span>
              </div>
              <div className="flex justify-between">
                <span>Delete Layer</span>
                <span className="font-mono-tabular">Del / Backspace</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                Properties
              </h3>
              <button
                type="button"
                onClick={() => onDeleteElement(selectedElement.id)}
                className="text-[11px] font-medium text-red-600 hover:text-red-700 cursor-pointer"
              >
                Delete
              </button>
            </div>

            {/* Layer Name */}
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Layer Name
              </label>
              <input
                type="text"
                value={selectedElement.name}
                onChange={(e) =>
                  onUpdateElement(selectedElement.id, { name: e.target.value }, false)
                }
                onBlur={() =>
                  onUpdateElement(selectedElement.id, { name: selectedElement.name }, true)
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {/* Position & Size in PDF Points */}
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Geometry (pt)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['X', 'x'],
                    ['Y', 'y'],
                    ['W', 'width'],
                    ['H', 'height'],
                  ] as const
                ).map(([label, prop]) => (
                  <div
                    key={prop}
                    className="flex items-center border border-slate-200 rounded-md px-2 py-1 bg-slate-50"
                  >
                    <span className="text-[10px] font-semibold text-slate-400 w-4">
                      {label}
                    </span>
                    <input
                      type="number"
                      step={0.5}
                      min={
                        prop === 'width' || prop === 'height'
                          ? selectedElement.type === 'whiteout'
                            ? 2
                            : 8
                          : 0
                      }
                      value={Number(selectedElement[prop].toFixed(1))}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isNaN(v)) return;
                        const minSize = selectedElement.type === 'whiteout' ? 2 : 8;
                        const clamped =
                          prop === 'width' || prop === 'height'
                            ? Math.max(minSize, v)
                            : Math.max(0, v);
                        onUpdateElement(selectedElement.id, { [prop]: clamped }, true);
                      }}
                      className="w-full bg-transparent text-xs font-mono-tabular text-right text-slate-900 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Whiteout Specific */}
            {selectedElement.type === 'whiteout' && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Cover Fill Color
                  </label>
                  <div className="flex items-center gap-1.5">
                    {['#ffffff', '#f8fafc', '#f1f5f9', '#0f172a'].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onUpdateElement(selectedElement.id, { fillColor: hex })
                        }
                        className={`w-6 h-6 rounded border ${
                          selectedElement.fillColor.toLowerCase() === hex
                            ? 'border-blue-600 ring-2 ring-blue-600/30'
                            : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Fill ${hex}`}
                      />
                    ))}
                    <input
                      type="color"
                      value={selectedElement.fillColor}
                      onChange={(e) =>
                        onUpdateElement(selectedElement.id, { fillColor: e.target.value })
                      }
                      className="w-7 h-6 p-0 border border-slate-300 rounded cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                    <span>Opacity</span>
                    <span className="font-mono-tabular">
                      {Math.round((selectedElement.opacity ?? 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={selectedElement.opacity ?? 1}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        opacity: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600"
                  />
                </div>
              </div>
            )}

            {/* Text Specific */}
            {selectedElement.type === 'text' && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Text Content
                  </label>
                  <textarea
                    rows={3}
                    value={selectedElement.text}
                    onChange={(e) =>
                      onUpdateElement(
                        selectedElement.id,
                        { text: e.target.value },
                        false
                      )
                    }
                    onBlur={() =>
                      onUpdateElement(
                        selectedElement.id,
                        { text: selectedElement.text },
                        true
                      )
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y"
                  />
                </div>

                <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                  <span>Opaque White Backing</span>
                  <input
                    type="checkbox"
                    checked={!!selectedElement.backgroundColor}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        backgroundColor: e.target.checked ? '#ffffff' : undefined,
                      })
                    }
                    className="rounded accent-blue-600"
                  />
                </label>

                {renderStyleMatcher(
                  selectedElement,
                  selectedElement.text || 'Sample Output Text'
                )}
              </div>
            )}

            {/* Image Specific */}
            {selectedElement.type === 'image' && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                    <span>Opacity</span>
                    <span className="font-mono-tabular">
                      {Math.round((selectedElement.opacity ?? 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={selectedElement.opacity ?? 1}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        opacity: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-blue-600"
                  />
                </div>

                <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                  <span>Lock Aspect Ratio</span>
                  <input
                    type="checkbox"
                    checked={selectedElement.lockAspectRatio}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        lockAspectRatio: e.target.checked,
                      })
                    }
                    className="rounded accent-blue-600"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => onReplaceImageClick(selectedElement.id)}
                  className="w-full py-1.5 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  Replace Image...
                </button>
              </div>
            )}

            {/* Form Field Specific (Template Creator & Questionnaire Config) */}
            {selectedElement.type === 'formField' && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Field Label / Prompt
                  </label>
                  <input
                    type="text"
                    value={selectedElement.questionLabel}
                    onChange={(e) =>
                      onUpdateElement(
                        selectedElement.id,
                        { questionLabel: e.target.value },
                        false
                      )
                    }
                    onBlur={() =>
                      onUpdateElement(
                        selectedElement.id,
                        { questionLabel: selectedElement.questionLabel },
                        true
                      )
                    }
                    placeholder="e.g. Client Full Name"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Field Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={selectedElement.description || ''}
                    onChange={(e) =>
                      onUpdateElement(
                        selectedElement.id,
                        { description: e.target.value },
                        false
                      )
                    }
                    onBlur={() =>
                      onUpdateElement(
                        selectedElement.id,
                        { description: selectedElement.description || '' },
                        true
                      )
                    }
                    placeholder="Shown on template worksheet if provided"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Field Type
                    </label>
                    <select
                      value={selectedElement.fieldType}
                      onChange={(e) =>
                        onUpdateElement(selectedElement.id, {
                          fieldType: e.target.value as FormFieldType,
                        })
                      }
                      className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="text">Single Line</option>
                      <option value="multiline">Paragraph</option>
                      <option value="date">Date</option>
                      <option value="checkbox">Checkbox</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Field Key
                    </label>
                    <input
                      type="text"
                      value={selectedElement.fieldKey}
                      onChange={(e) =>
                        onUpdateElement(
                          selectedElement.id,
                          {
                            fieldKey: e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9_]/g, '_'),
                          },
                          false
                        )
                      }
                      onBlur={() =>
                        onUpdateElement(
                          selectedElement.id,
                          { fieldKey: selectedElement.fieldKey },
                          true
                        )
                      }
                      className="w-full px-2 py-1.5 text-xs font-mono-tabular border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                {/* Duplicate / Link for Same Value Across Multiple Spots */}
                {(() => {
                  const allFormFields = elements.filter(
                    (el): el is FormFieldElement => el.type === 'formField'
                  );
                  const sameKeyPeers = allFormFields.filter(
                    (f) => f.fieldKey === selectedElement.fieldKey
                  );
                  const sameKeyCount = sameKeyPeers.length;

                  const otherFieldGroups = new Map<string, FormFieldElement>();
                  for (const f of allFormFields) {
                    if (
                      f.fieldKey !== selectedElement.fieldKey &&
                      !otherFieldGroups.has(f.fieldKey)
                    ) {
                      otherFieldGroups.set(f.fieldKey, f);
                    }
                  }
                  const linkableTargets = Array.from(otherFieldGroups.values());

                  return (
                    <div className="p-2.5 rounded-lg border border-blue-200/80 bg-blue-50/50 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-800 flex items-center gap-1.5">
                          <Link2 className="w-3.5 h-3.5 text-blue-600" />
                          <span>Repeat Value Across Form</span>
                        </span>
                        {sameKeyCount > 1 && (
                          <span className="text-[10px] font-mono-tabular font-semibold text-blue-700">
                            {sameKeyCount} linked spots
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onDuplicateElement(selectedElement.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer"
                          title="Create another box sharing this exact same value (Ctrl+D) — format it independently"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Duplicate (Same Value)</span>
                        </button>

                        {sameKeyCount > 1 && (
                          <button
                            type="button"
                            onClick={() => onLinkFormField(selectedElement.id, null)}
                            className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            title="Give this box its own independent Field Key"
                          >
                            <Unlink2 className="w-3 h-3" />
                            <span>Unlink</span>
                          </button>
                        )}
                      </div>

                      {sameKeyCount > 1 && (
                        <div className="space-y-1 pt-0.5">
                          <div className="text-[10px] text-slate-500">
                            Click any spot to style font, size, bold or italic separately:
                          </div>
                          <div className="space-y-1 max-h-24 overflow-y-auto">
                            {sameKeyPeers.map((spot, spotIdx) => {
                              const isActiveSpot = spot.id === selectedElement.id;
                              return (
                                <button
                                  key={spot.id}
                                  type="button"
                                  onClick={() => onSelectElement(spot.id)}
                                  className={`w-full px-2 py-1 rounded text-left text-[10px] flex items-center justify-between gap-1.5 border transition-colors cursor-pointer ${
                                    isActiveSpot
                                      ? 'bg-white border-blue-500 text-blue-900 font-semibold shadow-2xs'
                                      : 'bg-white/70 border-slate-200 text-slate-600 hover:bg-white hover:text-slate-900'
                                  }`}
                                >
                                  <span className="truncate">
                                    Spot {spotIdx + 1} · P{spot.pageIndex + 1}
                                  </span>
                                  <span className="font-mono-tabular shrink-0">
                                    {formatFontFamilyName(spot.fontFamily).split(' ')[0]} · {formatCompactStyle(spot)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {linkableTargets.length > 0 && (
                        <div>
                          <label className="block text-[10px] text-slate-500 mb-1">
                            Or link this box to match an existing field&apos;s value:
                          </label>
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                onLinkFormField(selectedElement.id, e.target.value);
                              }
                            }}
                            className="w-full px-2 py-1 text-[11px] bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                          >
                            <option value="">Link to another field...</option>
                            {linkableTargets.map((target) => (
                              <option key={target.id} value={target.fieldKey}>
                                {(target.questionLabel || target.name || target.fieldKey)} ({target.fieldKey})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Current Value
                  </label>
                  {selectedElement.fieldType === 'checkbox' ? (
                    <label className="flex items-center gap-2 text-xs text-slate-700 py-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={
                          (formValues[selectedElement.fieldKey] ??
                            selectedElement.defaultValue) === 'true'
                        }
                        onChange={(e) =>
                          onUpdateFormValue(
                            selectedElement.fieldKey,
                            e.target.checked ? 'true' : 'false'
                          )
                        }
                        className="rounded accent-blue-600"
                      />
                      <span>Checked</span>
                    </label>
                  ) : (
                    <input
                      type={selectedElement.fieldType === 'date' ? 'date' : 'text'}
                      value={
                        formValues[selectedElement.fieldKey] ??
                        selectedElement.defaultValue
                      }
                      placeholder={selectedElement.placeholder}
                      onChange={(e) =>
                        onUpdateFormValue(selectedElement.fieldKey, e.target.value)
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                </div>

                <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer pt-1">
                  <span>Show Box Outline if Empty</span>
                  <input
                    type="checkbox"
                    checked={selectedElement.showBoxBorder}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        showBoxBorder: e.target.checked,
                      })
                    }
                    className="rounded accent-blue-600"
                  />
                </label>

                <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
                  <span>Required in Questionnaire</span>
                  <input
                    type="checkbox"
                    checked={selectedElement.required}
                    onChange={(e) =>
                      onUpdateElement(selectedElement.id, {
                        required: e.target.checked,
                      })
                    }
                    className="rounded accent-blue-600"
                  />
                </label>

                {renderStyleMatcher(
                  selectedElement,
                  (formValues[selectedElement.fieldKey] ??
                    selectedElement.defaultValue) ||
                    selectedElement.placeholder ||
                    'Sample Output Text',
                  elements.filter(
                    (el) =>
                      el.type === 'formField' &&
                      el.fieldKey === selectedElement.fieldKey
                  ).length > 1
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
