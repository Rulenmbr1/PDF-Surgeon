import React, { useEffect, useState } from 'react';
import { FolderOpen, Laptop, ShieldCheck, Terminal, X } from 'lucide-react';
import {
  getAppRootDirectory,
  isDesktopExecutable,
  openAppRootDirectory,
} from '../utils/storage';

interface PortableGuideModalProps {
  isOpen: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  onTriggerInstall: () => void;
  onClose: () => void;
}

export const PortableGuideModal: React.FC<PortableGuideModalProps> = ({
  isOpen,
  isInstallable,
  isInstalled,
  onTriggerInstall,
  onClose,
}) => {
  const [rootDir, setRootDir] = useState<string | null>(null);
  const isDesktop = isDesktopExecutable();

  useEffect(() => {
    if (!isOpen || !isDesktop) return;
    getAppRootDirectory().then(setRootDir);
  }, [isOpen, isDesktop]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Laptop className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              Portable &amp; Offline Windows Setup
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md"
            aria-label="Close portable guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-600 leading-relaxed">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">
                100% Local Processing &amp; Portable Root Storage
              </p>
              <p className="mt-0.5">
                PDF Surgeon renders, edits, detects fonts, and exports PDFs entirely offline. When packaged as a Windows <code className="font-mono-tabular bg-slate-200/70 px-1 rounded">.exe</code>, all exported PDFs, template libraries (<code className="font-mono-tabular bg-slate-200/70 px-1 rounded">pdf-surgeon-templates.json</code>), and template files save directly into the application&apos;s root folder.
              </p>
            </div>
          </div>

          {isDesktop ? (
            <div className="p-3.5 rounded-lg bg-blue-50/70 border border-blue-200 space-y-2">
              <div className="text-xs font-semibold text-slate-900">
                Active Save Folder (Application Root)
              </div>
              <div className="font-mono-tabular text-[11px] bg-white border border-blue-200 rounded px-2.5 py-1.5 text-slate-800 break-all">
                {rootDir || 'Resolving application root folder...'}
              </div>
              <button
                type="button"
                onClick={() => openAppRootDirectory()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Open App Root Folder</span>
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-900">
                  Option 1: Build Portable Windows .exe (Root-Folder Saving)
                </h3>
                <p>
                  Everything is pre-configured (<code className="font-mono-tabular bg-slate-100 px-1 py-0.5 rounded">vite.config.ts</code> relative base, <code className="font-mono-tabular bg-slate-100 px-1 py-0.5 rounded">electron/main.cjs</code>, <code className="font-mono-tabular bg-slate-100 px-1 py-0.5 rounded">electron/preload.cjs</code>, and <code className="font-mono-tabular bg-slate-100 px-1 py-0.5 rounded">electron-builder</code> config). On Windows:
                </p>
                <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono-tabular text-[11px] overflow-x-auto">
{`npm install
npm install -D electron electron-builder
npm run pack:exe`}
                </pre>
                <p className="text-[11px] text-slate-500">
                  Outputs <code className="font-mono-tabular bg-slate-100 px-1 rounded">release/PDF-Surgeon-Portable.exe</code>. Anywhere you place that <code className="font-mono-tabular bg-slate-100 px-1 rounded">.exe</code> becomes the root folder where all saved PDFs and templates are written.
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <Terminal className="w-3.5 h-3.5 text-slate-600" />
                  <span>Option 2: Install Browser Standalone Offline App</span>
                </div>
                {isInstalled ? (
                  <p className="text-emerald-700 font-medium">
                    PDF Surgeon is already running in standalone desktop mode.
                  </p>
                ) : isInstallable ? (
                  <button
                    type="button"
                    onClick={onTriggerInstall}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md cursor-pointer"
                  >
                    Install PDF Surgeon Now
                  </button>
                ) : (
                  <p>
                    In browser preview mode, files save to your browser Downloads folder and templates persist in IndexedDB. For direct root-folder saving, build or run the Electron <code className="font-mono-tabular bg-slate-100 px-1 py-0.5 rounded">.exe</code> above.
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
