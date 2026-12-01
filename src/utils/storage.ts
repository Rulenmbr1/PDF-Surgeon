import type { DocumentTemplate } from '../types/editor';

export interface DesktopSaveResult {
  savedPath: string;
  fileName: string;
  rootDir: string;
}

export interface DesktopDeleteResult {
  deleted: boolean;
  fileName: string;
  targetPath: string;
}

export interface TemplateSaveResult {
  savedPath: string;
  fileName: string;
  templatesDir: string;
}

export interface PdfSurgeonDesktopBridge {
  isDesktop: boolean;
  getRootDir: () => Promise<string>;
  getTemplatesDir: () => Promise<string>;
  saveBinaryToRoot: (
    fileName: string,
    bytes: Uint8Array
  ) => Promise<DesktopSaveResult>;
  saveTextToRoot: (
    fileName: string,
    text: string
  ) => Promise<DesktopSaveResult>;
  deleteFileFromRoot: (fileName: string) => Promise<DesktopDeleteResult>;
  fetchUrlBytes: (url: string) => Promise<Uint8Array>;
  readTemplates: () => Promise<DocumentTemplate[]>;
  saveTemplateFile: (template: DocumentTemplate) => Promise<TemplateSaveResult>;
  deleteTemplateFile: (templateId: string) => Promise<{ deleted: boolean }>;
  writeTemplates: (
    templates: DocumentTemplate[]
  ) => Promise<{ savedPath: string; rootDir: string }>;
  openRootFolder: () => Promise<string>;
  openTemplatesFolder: () => Promise<string>;
}

declare global {
  interface Window {
    pdfSurgeonDesktop?: PdfSurgeonDesktopBridge;
  }
}

const DB_NAME = 'pdf-surgeon-offline-db';
const STORE_NAME = 'templates';
const DB_VERSION = 1;

export function isDesktopExecutable(): boolean {
  return typeof window !== 'undefined' && !!window.pdfSurgeonDesktop?.isDesktop;
}

export async function getAppRootDirectory(): Promise<string | null> {
  if (!isDesktopExecutable()) return null;
  try {
    return await window.pdfSurgeonDesktop!.getRootDir();
  } catch {
    return null;
  }
}

export async function openAppRootDirectory(): Promise<void> {
  if (!isDesktopExecutable()) return;
  await window.pdfSurgeonDesktop!.openRootFolder();
}

export async function openTemplatesDirectory(): Promise<void> {
  if (!isDesktopExecutable()) return;
  await window.pdfSurgeonDesktop!.openTemplatesFolder();
}

export async function deleteSavedRootFile(
  fileName: string
): Promise<DesktopDeleteResult | null> {
  if (!isDesktopExecutable()) return null;
  return window.pdfSurgeonDesktop!.deleteFileFromRoot(fileName);
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listSavedTemplates(): Promise<DocumentTemplate[]> {
  if (isDesktopExecutable()) {
    try {
      const rows = await window.pdfSurgeonDesktop!.readTemplates();
      return [...rows].sort((a, b) => b.updatedAt - a.updatedAt);
    } catch {
      return [];
    }
  }

  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as DocumentTemplate[]) || [];
        rows.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveTemplateLocally(
  template: DocumentTemplate
): Promise<{ mode: 'folder' | 'indexeddb'; fileName?: string; savedPath?: string }> {
  if (isDesktopExecutable()) {
    const res = await window.pdfSurgeonDesktop!.saveTemplateFile(template);
    return {
      mode: 'folder',
      fileName: res.fileName,
      savedPath: res.savedPath,
    };
  }

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(template);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  return { mode: 'indexeddb' };
}

export async function deleteTemplateLocally(id: string): Promise<void> {
  if (isDesktopExecutable()) {
    await window.pdfSurgeonDesktop!.deleteTemplateFile(id);
    return;
  }

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function savePdfToOutput(
  bytes: Uint8Array,
  filename: string
): Promise<{ mode: 'root' | 'download'; fileName: string; savedPath?: string }> {
  if (isDesktopExecutable()) {
    const res = await window.pdfSurgeonDesktop!.saveBinaryToRoot(filename, bytes);
    return { mode: 'root', fileName: res.fileName, savedPath: res.savedPath };
  }
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  downloadBlob(blob, filename);
  return { mode: 'download', fileName: filename };
}

export async function saveTextFileToOutput(
  text: string,
  filename: string
): Promise<{ mode: 'root' | 'download'; fileName: string; savedPath?: string }> {
  if (isDesktopExecutable()) {
    const res = await window.pdfSurgeonDesktop!.saveTextToRoot(filename, text);
    return { mode: 'root', fileName: res.fileName, savedPath: res.savedPath };
  }
  const blob = new Blob([text], { type: 'application/json' });
  downloadBlob(blob, filename);
  return { mode: 'download', fileName: filename };
}
