import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, Eraser, X } from 'lucide-react';
import type { FormFieldElement, PageElement } from '../types/editor';

interface QuestionnaireModalProps {
  isOpen: boolean;
  elements: PageElement[];
  formValues: Record<string, string>;
  onClose: () => void;
  onApplyAnswers: (answers: Record<string, string>, alsoExport: boolean) => void;
}

export const QuestionnaireModal: React.FC<QuestionnaireModalProps> = ({
  isOpen,
  elements,
  formValues,
  onClose,
  onApplyAnswers,
}) => {
  // Deduplicate form fields by fieldKey, sorted by pageIndex then Y coordinate
  const { uniqueFields, fieldGroupMeta } = useMemo(() => {
    const raw = elements
      .filter((el): el is FormFieldElement => el.type === 'formField')
      .sort((a, b) =>
        a.pageIndex !== b.pageIndex ? a.pageIndex - b.pageIndex : a.y - b.y
      );
    const seen = new Set<string>();
    const list: FormFieldElement[] = [];
    const meta = new Map<
      string,
      { count: number; pages: number[]; styles: string[] }
    >();

    const formatSpotStyle = (f: FormFieldElement) => {
      const parts = [`${f.fontSize}pt`];
      if (f.bold) parts.push('Bold');
      if (f.italic) parts.push('Italic');
      return parts.join(' ');
    };

    for (const f of raw) {
      const entry = meta.get(f.fieldKey) || { count: 0, pages: [], styles: [] };
      entry.count += 1;
      if (!entry.pages.includes(f.pageIndex + 1)) {
        entry.pages.push(f.pageIndex + 1);
      }
      const styleLabel = formatSpotStyle(f);
      if (!entry.styles.includes(styleLabel)) {
        entry.styles.push(styleLabel);
      }
      meta.set(f.fieldKey, entry);

      if (!seen.has(f.fieldKey)) {
        seen.add(f.fieldKey);
        list.push(f);
      }
    }
    return { uniqueFields: list, fieldGroupMeta: meta };
  }, [elements]);

  const [draft, setDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    const init: Record<string, string> = {};
    for (const f of uniqueFields) {
      init[f.fieldKey] = formValues[f.fieldKey] ?? f.defaultValue ?? '';
    }
    setDraft(init);
  }, [isOpen, uniqueFields, formValues]);

  if (!isOpen) return null;

  const filledCount = uniqueFields.filter((f) => {
    const val = draft[f.fieldKey] || '';
    if (f.fieldType === 'checkbox') return val === 'true';
    return val.trim().length > 0;
  }).length;

  const handleClearAll = () => {
    const cleared: Record<string, string> = {};
    for (const f of uniqueFields) {
      cleared[f.fieldKey] = '';
    }
    setDraft(cleared);
  };

  const handleSubmit = (e: React.FormEvent, alsoExport: boolean) => {
    e.preventDefault();
    onApplyAnswers(draft, alsoExport);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Template Worksheet
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter each field’s new value in the blank input boxes below to populate the document.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
            aria-label="Close worksheet"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => handleSubmit(e, false)}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          {uniqueFields.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No Form Fields exist in this document yet. Use Whiteout in Template Mode or the Form Field tool to create fields.
            </div>
          ) : (
            uniqueFields.map((field, index) => {
              const val = draft[field.fieldKey] ?? '';
              const label =
                (field.questionLabel || '').trim() ||
                field.name ||
                field.fieldKey;
              const desc = (field.description || '').trim();
              const meta = fieldGroupMeta.get(field.fieldKey);
              const spotCount = meta?.count || 1;
              const pageText =
                meta && meta.pages.length > 1
                  ? `Pages ${meta.pages.join(', ')}`
                  : `Page ${field.pageIndex + 1}`;

              return (
                <div
                  key={field.id}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/60 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <label
                        htmlFor={`q-${field.fieldKey}`}
                        className="text-xs font-semibold text-slate-900 block"
                      >
                        {index + 1}. {label}
                        {field.required && (
                          <span className="text-red-600 ml-1" title="Required">
                            *
                          </span>
                        )}
                      </label>
                      {desc && (
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                          {desc}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0 text-right">
                      {spotCount > 1 ? `${spotCount} spots · ` : ''}
                      {pageText} ·{' '}
                      {meta && meta.styles.length > 1
                        ? meta.styles.slice(0, 3).join(', ') +
                          (meta.styles.length > 3 ? '…' : '')
                        : meta?.styles[0] || `${field.fontSize}pt`}
                    </span>
                  </div>

                  {field.fieldType === 'checkbox' ? (
                    <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer py-1">
                      <input
                        id={`q-${field.fieldKey}`}
                        type="checkbox"
                        checked={val === 'true'}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [field.fieldKey]: e.target.checked ? 'true' : 'false',
                          }))
                        }
                        className="w-4 h-4 rounded accent-blue-600"
                      />
                      <span>Yes, mark checkbox on document</span>
                    </label>
                  ) : field.fieldType === 'multiline' ? (
                    <textarea
                      id={`q-${field.fieldKey}`}
                      rows={3}
                      value={val}
                      required={field.required}
                      placeholder={field.placeholder || 'Enter new value...'}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [field.fieldKey]: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  ) : (
                    <input
                      id={`q-${field.fieldKey}`}
                      type={field.fieldType === 'date' ? 'date' : 'text'}
                      value={val}
                      required={field.required}
                      placeholder={field.placeholder || 'Enter new value...'}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [field.fieldKey]: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  )}
                </div>
              );
            })
          )}

          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono-tabular text-slate-500">
                {filledCount} of {uniqueFields.length} filled
              </span>
              {uniqueFields.length > 0 && filledCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <Eraser className="w-3 h-3" />
                  <span>Clear All</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Apply to Document</span>
              </button>
              <button
                type="button"
                onClick={(e) => handleSubmit(e, true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Apply & Export PDF</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
