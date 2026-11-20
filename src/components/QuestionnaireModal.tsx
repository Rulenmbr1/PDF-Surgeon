import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, X } from 'lucide-react';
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
  const uniqueFields = useMemo(() => {
    const raw = elements
      .filter((el): el is FormFieldElement => el.type === 'formField')
      .sort((a, b) =>
        a.pageIndex !== b.pageIndex ? a.pageIndex - b.pageIndex : a.y - b.y
      );
    const seen = new Set<string>();
    const list: FormFieldElement[] = [];
    for (const f of raw) {
      if (!seen.has(f.fieldKey)) {
        seen.add(f.fieldKey);
        list.push(f);
      }
    }
    return list;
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
              Template Questionnaire
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Answer the prompts below to populate all matching fields in the PDF automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md"
            aria-label="Close questionnaire"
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
              No Form Fields exist in this document yet. Use the Form Field tool in the toolbar to create template questions.
            </div>
          ) : (
            uniqueFields.map((field, index) => {
              const val = draft[field.fieldKey] ?? '';
              return (
                <div
                  key={field.id}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`q-${field.fieldKey}`}
                      className="text-xs font-semibold text-slate-900"
                    >
                      {index + 1}. {field.questionLabel || field.fieldKey}
                      {field.required && (
                        <span className="text-red-600 ml-1" title="Required">
                          *
                        </span>
                      )}
                    </label>
                    <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                      Page {field.pageIndex + 1} · {field.fontSize}pt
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
                      placeholder={field.placeholder || 'Enter response...'}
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
                      placeholder={field.placeholder || 'Enter response...'}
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

          <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
            <span className="text-xs font-mono-tabular text-slate-500">
              {filledCount} of {uniqueFields.length} answered
            </span>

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
