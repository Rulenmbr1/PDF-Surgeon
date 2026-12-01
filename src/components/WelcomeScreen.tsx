import React, { useState } from 'react';
import {
  ClipboardList,
  FilePlus2,
  FileText,
  FolderOpen,
  Globe,
  Layers,
  Pipette,
  Upload,
} from 'lucide-react';
import type { DocumentTemplate } from '../types/editor';

interface WelcomeScreenProps {
  templates: DocumentTemplate[];
  onOpenFileClick: () => void;
  onDropPdfFile: (file: File) => void;
  onCreateBlankPdf: (preset: 'letter' | 'a4') => void;
  onLoadSampleDocument: () => void;
  onOpenTemplatesModal: () => void;
  onOpenWebSearch: () => void;
  onLoadTemplate: (tpl: DocumentTemplate, openQuestionnaire: boolean) => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  templates,
  onOpenFileClick,
  onDropPdfFile,
  onCreateBlankPdf,
  onLoadSampleDocument,
  onOpenTemplatesModal,
  onOpenWebSearch,
  onLoadTemplate,
}) => {
  const [isDragging, setIsDragging] = useState(false);

  return (
    <main className="flex-1 overflow-y-auto bg-[#EEF2F6] p-6 sm:p-10 flex flex-col items-center justify-center">
      <div className="w-full max-w-4xl space-y-6">
        {/* Hero Dropzone & Primary Actions */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file && file.type === 'application/pdf') {
              onDropPdfFile(file);
            } else if (file && file.name.toLowerCase().endsWith('.pdf')) {
              onDropPdfFile(file);
            }
          }}
          className={`bg-white rounded-xl border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
            isDragging
              ? 'border-blue-600 bg-blue-50/40'
              : 'border-slate-300'
          }`}
        >
          <div className="mx-auto w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center mb-4">
            <Upload className="w-5 h-5" />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Open, edit, and export PDFs completely offline
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
            Drop any local PDF onto this workspace. Every file stays strictly on your device—zero uploads, zero cloud dependencies.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenFileClick}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Open Local PDF</span>
            </button>

            <button
              type="button"
              onClick={onLoadSampleDocument}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Load Sample Work Order</span>
            </button>

            <button
              type="button"
              onClick={() => onCreateBlankPdf('letter')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>New Blank Letter</span>
            </button>

            <button
              type="button"
              onClick={() => onCreateBlankPdf('a4')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>New Blank A4</span>
            </button>

            <button
              type="button"
              onClick={onOpenWebSearch}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 text-blue-600" />
              <span>Find Online PDF</span>
            </button>
          </div>
        </div>

        {/* Core Capabilities & Saved Templates Split */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Precision Offline Toolkit
            </h2>
            <div className="space-y-2.5 text-xs text-slate-600">
              <div className="flex items-start gap-2.5">
                <Layers className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-800">
                    Layer-Ordered Whiteout, Text & Images:
                  </span>{' '}
                  Stack whiteouts above or below text and device images with full undo/redo history.
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Pipette className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-800">
                    Font & Size Identifier:
                  </span>{' '}
                  Click any existing text in an uploaded PDF to match its exact font, point size, and ink color.
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ClipboardList className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-800">
                    Questionnaire Form Templates:
                  </span>{' '}
                  Define reusable input boxes and auto-populate entire documents from a guided form.
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Saved Offline Templates
                </h2>
                <button
                  type="button"
                  onClick={onOpenTemplatesModal}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  Manage All
                </button>
              </div>

              {templates.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 leading-relaxed">
                  No templates saved on this device yet. Open any PDF (or try the Sample Work Order), place Form Fields, and click <strong>Save Template</strong>.
                </p>
              ) : (
                <div className="space-y-2">
                  {templates.slice(0, 3).map((tpl) => (
                    <div
                      key={tpl.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {tpl.name}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-slate-500">
                          {tpl.pageCount} pages · {tpl.fieldCount} fields
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onLoadTemplate(tpl, tpl.fieldCount > 0)}
                        className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md shrink-0 cursor-pointer"
                      >
                        {tpl.fieldCount > 0 ? 'Open Worksheet' : 'Open'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
