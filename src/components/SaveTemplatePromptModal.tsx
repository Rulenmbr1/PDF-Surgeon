import React, { useEffect, useState } from 'react';
import { FolderCheck, LayoutTemplate, Save, X } from 'lucide-react';
import type { FormFieldElement, PageElement } from '../types/editor';
import { isDesktopExecutable } from '../utils/storage';

export interface FieldDetailDraft {
  id: string;
  fieldKey: string;
  questionLabel: string;
  description: string;
}

interface SaveTemplatePromptModalProps {
  isOpen: boolean;
  defaultName: string;
  elements: PageElement[];
  isExitFlow?: boolean;
  onSaveTemplate: (
    name: string,
    description: string,
    fieldUpdates: FieldDetailDraft[]
  ) => Promise<void>;
  onSkipAndProceed?: () => void;
  onClose: () => void;
}

export const SaveTemplatePromptModal: React.FC<SaveTemplatePromptModalProps> = ({
  isOpen,
  defaultName,
  elements,
  isExitFlow = false,
  onSaveTemplate,
  onSkipAndProceed,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fieldDrafts, setFieldDrafts] = useState<FieldDetailDraft[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const formFields = elements.filter(
    (el): el is FormFieldElement => el.type === 'formField'
  );

  useEffect(() => {
    if (!isOpen) return;
    setName(defaultName.replace(/\.pdf$/i, '') || 'Untitled Template');
    setDescription('');
    setFieldDrafts(
      formFields.map((f) => ({
        id: f.id,
        fieldKey: f.fieldKey,
        questionLabel: f.questionLabel,
        description: f.description || '',
      }))
    );
  }, [isOpen, defaultName]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      await onSaveTemplate(name.trim(), description.trim(), fieldDrafts);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col max-h-[88vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <LayoutTemplate className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Save Document as Template?
              </h2>
              <p className="text-[11px] text-slate-500">
                {isDesktopExecutable()
                  ? 'Saves inside the "Templates" folder in the app root directory.'
                  : 'Saves locally in your offline Template Library.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-md cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Template Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Service Work Order"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Template Description (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Notes about when to use this template"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Form Fields ({formFields.length}) — Optional Details
              </span>
              <span className="text-[11px] text-slate-500">
                Skip any field now and edit later if needed
              </span>
            </div>

            {formFields.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 text-center">
                No form fields added yet. You can still save this layout or go back and white out areas to add fields.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {formFields.map((field, idx) => {
                  const draft = fieldDrafts.find((d) => d.id === field.id);
                  const currentKey = draft?.fieldKey ?? field.fieldKey;
                  const sameKeyPeers = fieldDrafts.filter(
                    (d) => d.fieldKey === currentKey
                  );
                  const formatBadge = [
                    field.fontFamily === 'times'
                      ? 'Times'
                      : field.fontFamily === 'courier'
                        ? 'Courier'
                        : 'Helvetica',
                    `${field.fontSize}pt`,
                    field.bold ? 'Bold' : '',
                    field.italic ? 'Italic' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  const isLinkedToEarlier = fieldDrafts.some(
                    (d) => d.id !== field.id && d.fieldKey === currentKey
                  );
                  const otherKeyGroups = Array.from(
                    new Map(
                      fieldDrafts
                        .filter((d) => d.id !== field.id && d.fieldKey !== currentKey)
                        .map((d) => [d.fieldKey, d])
                    ).values()
                  );

                  return (
                    <div key={field.id} className="p-3 bg-white space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-mono-tabular">
                          Field #{idx + 1} · P{field.pageIndex + 1} · {formatBadge}
                          {sameKeyPeers.length > 1 && (
                            <span className="ml-1.5 text-blue-600 font-semibold">
                              (Linked · {sameKeyPeers.length} spots)
                            </span>
                          )}
                        </span>
                        {(otherKeyGroups.length > 0 || isLinkedToEarlier) && (
                          <select
                            value={isLinkedToEarlier ? `__linked__:${currentKey}` : '__self__'}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '__self__') return;
                              if (val === '__unlink__') {
                                const used = new Set(fieldDrafts.map((d) => d.fieldKey));
                                let n = fieldDrafts.length + 1;
                                while (used.has(`field_${n}`)) n += 1;
                                const freshKey = `field_${n}`;
                                setFieldDrafts((prev) =>
                                  prev.map((item) =>
                                    item.id === field.id
                                      ? { ...item, fieldKey: freshKey }
                                      : item
                                  )
                                );
                                return;
                              }
                              const nextKey = val.replace(/^__key__:/, '');
                              const source = fieldDrafts.find(
                                (d) => d.fieldKey === nextKey && d.id !== field.id
                              );
                              setFieldDrafts((prev) =>
                                prev.map((item) =>
                                  item.id === field.id
                                    ? {
                                        ...item,
                                        fieldKey: nextKey,
                                        questionLabel:
                                          source?.questionLabel || item.questionLabel,
                                        description:
                                          source?.description ?? item.description,
                                      }
                                    : item
                                )
                              );
                            }}
                            className="px-2 py-0.5 text-[11px] bg-slate-50 border border-slate-200 rounded text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-600"
                            title="Share the same value with another field while keeping this spot's font & style"
                          >
                            {isLinkedToEarlier ? (
                              <>
                                <option value={`__linked__:${currentKey}`}>
                                  Linked value ({currentKey})
                                </option>
                                <option value="__unlink__">
                                  Make unique (unlink)
                                </option>
                              </>
                            ) : (
                              <option value="__self__">
                                Unique value ({currentKey})
                              </option>
                            )}
                            {otherKeyGroups.map((other) => (
                              <option key={other.id} value={`__key__:${other.fieldKey}`}>
                                Same value as: {other.questionLabel || other.fieldKey}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={draft?.questionLabel ?? field.questionLabel}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFieldDrafts((prev) =>
                              prev.map((item) =>
                                item.fieldKey === currentKey
                                  ? { ...item, questionLabel: val }
                                  : item
                              )
                            );
                          }}
                          placeholder={`Field ${idx + 1} label (optional)`}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <input
                          type="text"
                          value={draft?.description ?? field.description ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFieldDrafts((prev) =>
                              prev.map((item) =>
                                item.fieldKey === currentKey
                                  ? { ...item, description: val }
                                  : item
                              )
                            );
                          }}
                          placeholder="Description shown on worksheet (optional)"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <FolderCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Folder: Templates/</span>
            </div>

            <div className="flex items-center gap-2">
              {isExitFlow && onSkipAndProceed && (
                <button
                  type="button"
                  onClick={onSkipAndProceed}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Skip Saving
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Continue Editing
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save to Templates Folder'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
