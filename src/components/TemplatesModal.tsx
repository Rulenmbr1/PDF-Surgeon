import React, { useRef, useState } from 'react';
import {
  ClipboardList,
  Download,
  FileUp,
  FolderOpen,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { DocumentTemplate } from '../types/editor';
import {
  isDesktopExecutable,
  openTemplatesDirectory,
  saveTextFileToOutput,
} from '../utils/storage';

interface TemplatesModalProps {
  isOpen: boolean;
  hasActiveDocument: boolean;
  defaultSaveName: string;
  templates: DocumentTemplate[];
  onClose: () => void;
  onSaveCurrentTemplate: (name: string, description: string) => Promise<void>;
  onLoadTemplate: (template: DocumentTemplate, openQuestionnaire: boolean) => void;
  onDeleteTemplate: (id: string) => void;
  onImportTemplateFile: (file: File) => void;
  onNotify?: (msg: string) => void;
}

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  isOpen,
  hasActiveDocument,
  defaultSaveName,
  templates,
  onClose,
  onSaveCurrentTemplate,
  onLoadTemplate,
  onDeleteTemplate,
  onImportTemplateFile,
  onNotify,
}) => {
  const [name, setName] = useState(defaultSaveName.replace(/\.pdf$/i, '') || 'Untitled Template');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      await onSaveCurrentTemplate(name.trim(), description.trim());
      setDescription('');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportTemplateJson = async (tpl: DocumentTemplate) => {
    const json = JSON.stringify(tpl, null, 2);
    const safeName = tpl.name.replace(/[^a-z0-9-_]+/gi, '_').toLowerCase();
    const outName = `${safeName || 'template'}.pdfsurgeon.json`;
    const res = await saveTextFileToOutput(json, outName);
    if (res.mode === 'root') {
      onNotify?.(`Saved template file to app folder: ${res.fileName}`);
    } else {
      onNotify?.(`Exported ${res.fileName}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Offline Template Library
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isDesktopExecutable()
                ? 'Templates are saved inside the Templates folder in the app root directory.'
                : 'Templates store your PDF, layers, and worksheet fields locally on this device.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
            aria-label="Close templates"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Save Current Document as Template */}
          {hasActiveDocument && (
            <form
              onSubmit={handleSave}
              className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900">
                  Save Active Document as Reusable Template
                </h3>
              </div>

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
                    placeholder="e.g. Client Service Agreement"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Standard rate schedule + sign-off"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {isSaving
                      ? 'Saving...'
                      : isDesktopExecutable()
                        ? 'Save to Templates Folder'
                        : 'Save to Offline Library'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* Import / Folder Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xs font-semibold text-slate-900">
              Saved Templates ({templates.length})
            </h3>
            <div className="flex items-center gap-2">
              {isDesktopExecutable() && (
                <button
                  type="button"
                  onClick={() => openTemplatesDirectory()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
                  title="Open Templates folder in File Explorer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-blue-600" />
                  <span>Open Templates Folder</span>
                </button>
              )}
              <input
                ref={importInputRef}
                type="file"
                accept=".json,.pdfsurgeon.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportTemplateFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>Import .pdfsurgeon.json</span>
              </button>
            </div>
          </div>

          {templates.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
              No saved templates yet. Open a local PDF and choose Template Mode, or add Form Fields and save here for instant worksheet fill-in.
            </div>
          ) : (
            <div className="space-y-2.5">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-3.5 rounded-lg border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {tpl.name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular">{tpl.pageCount} pages</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {tpl.fieldCount} form fields
                      </span>
                      {tpl.description && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[220px]">{tpl.description}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {tpl.fieldCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onLoadTemplate(tpl, true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer"
                        title="Open template and launch the blank input worksheet"
                      >
                        <ClipboardList className="w-3.5 h-3.5" />
                        <span>Open Worksheet</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onLoadTemplate(tpl, false)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                      title="Open template in editor"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportTemplateJson(tpl)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                      title="Export portable .pdfsurgeon.json file"
                      aria-label="Export portable template"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteTemplate(tpl.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                      title="Delete template"
                      aria-label="Delete template"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
