const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const TEMPLATES_DB_FILE = 'pdf-surgeon-templates.json';
const TEMPLATES_FOLDER_NAME = 'Templates';

function getAppRootDir() {
  // electron-builder portable .exe sets PORTABLE_EXECUTABLE_DIR to the folder containing the .exe
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    return process.env.PORTABLE_EXECUTABLE_DIR;
  }
  if (app.isPackaged) {
    return path.dirname(app.getPath('exe'));
  }
  return path.resolve(__dirname, '..');
}

function getTemplatesDir() {
  return path.join(getAppRootDir(), TEMPLATES_FOLDER_NAME);
}

function sanitizeFileName(rawName, fallback) {
  const base = path.basename(String(rawName || fallback || 'output.pdf'));
  const clean = base.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
  return clean || fallback || 'output.pdf';
}

function assertInsideDir(parentDir, targetPath) {
  const resolvedParent = path.resolve(parentDir);
  const resolvedTarget = path.resolve(targetPath);
  if (!resolvedTarget.startsWith(resolvedParent + path.sep)) {
    throw new Error('Path outside allowed directory.');
  }
  return resolvedTarget;
}

async function readTemplatesFromFolder() {
  const templatesDir = getTemplatesDir();
  const byId = new Map();

  try {
    const entries = await fs.promises.readdir(templatesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.json')) continue;
      const fullPath = path.join(templatesDir, entry.name);
      try {
        const raw = await fs.promises.readFile(fullPath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.id === 'string' && typeof parsed.pdfBase64 === 'string' && Array.isArray(parsed.elements)) {
          byId.set(parsed.id, parsed);
        }
      } catch {
        // Ignore malformed json files
      }
    }
  } catch {
    // Folder does not exist yet
  }

  // Also check legacy pdf-surgeon-templates.json in rootDir for backward compatibility
  try {
    const legacyPath = path.join(getAppRootDir(), TEMPLATES_DB_FILE);
    const raw = await fs.promises.readFile(legacyPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const tpl of parsed) {
        if (tpl && typeof tpl.id === 'string' && !byId.has(tpl.id)) {
          byId.set(tpl.id, tpl);
        }
      }
    }
  } catch {
    // No legacy file
  }

  return Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

async function saveTemplateToFolder(template) {
  const templatesDir = getTemplatesDir();
  await fs.promises.mkdir(templatesDir, { recursive: true });

  const safeBase = sanitizeFileName(template?.name || 'template', 'template')
    .replace(/\.pdfsurgeon\.json$/i, '')
    .replace(/\.json$/i, '');
  let targetFileName = `${safeBase}.pdfsurgeon.json`;

  // Check existing files in Templates folder for same template ID or name collision
  try {
    const entries = await fs.promises.readdir(templatesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.json')) continue;
      const fullPath = path.join(templatesDir, entry.name);
      try {
        const existing = JSON.parse(await fs.promises.readFile(fullPath, 'utf8'));
        if (existing && existing.id === template.id && entry.name !== targetFileName) {
          await fs.promises.unlink(assertInsideDir(templatesDir, fullPath));
        } else if (
          existing &&
          existing.id !== template.id &&
          entry.name.toLowerCase() === targetFileName.toLowerCase()
        ) {
          const suffix = String(template.id || Date.now()).slice(-4);
          targetFileName = `${safeBase}_${suffix}.pdfsurgeon.json`;
        }
      } catch {
        // Ignore unreadable file
      }
    }
  } catch {
    // Ignore readdir errors
  }

  const targetPath = assertInsideDir(templatesDir, path.join(templatesDir, targetFileName));
  await fs.promises.writeFile(targetPath, JSON.stringify(template, null, 2), 'utf8');
  return { savedPath: targetPath, fileName: targetFileName, templatesDir };
}

async function deleteTemplateFromFolder(templateId) {
  const templatesDir = getTemplatesDir();
  try {
    const entries = await fs.promises.readdir(templatesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.json')) continue;
      const fullPath = path.join(templatesDir, entry.name);
      try {
        const parsed = JSON.parse(await fs.promises.readFile(fullPath, 'utf8'));
        if (parsed && parsed.id === templateId) {
          await fs.promises.unlink(assertInsideDir(templatesDir, fullPath));
        }
      } catch {
        // Ignore
      }
    }
  } catch {
    // Ignore
  }

  // Also clean from legacy file if present
  try {
    const legacyPath = path.join(getAppRootDir(), TEMPLATES_DB_FILE);
    const raw = await fs.promises.readFile(legacyPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const next = parsed.filter((t) => t && t.id !== templateId);
      if (next.length !== parsed.length) {
        await fs.promises.writeFile(legacyPath, JSON.stringify(next, null, 2), 'utf8');
      }
    }
  } catch {
    // Ignore
  }
}

function registerIpcHandlers() {
  ipcMain.handle('pdfsurgeon:get-root-dir', () => {
    return getAppRootDir();
  });

  ipcMain.handle('pdfsurgeon:get-templates-dir', async () => {
    const dir = getTemplatesDir();
    await fs.promises.mkdir(dir, { recursive: true });
    return dir;
  });

  ipcMain.handle('pdfsurgeon:save-binary-to-root', async (_event, payload) => {
    const rootDir = getAppRootDir();
    const fileName = sanitizeFileName(payload?.fileName, 'document_edited.pdf');
    const targetPath = path.join(rootDir, fileName);
    const buf = Buffer.from(payload?.bytes || []);
    await fs.promises.mkdir(rootDir, { recursive: true });
    await fs.promises.writeFile(targetPath, buf);
    return { savedPath: targetPath, fileName, rootDir };
  });

  ipcMain.handle('pdfsurgeon:save-text-to-root', async (_event, payload) => {
    const rootDir = getAppRootDir();
    const fileName = sanitizeFileName(payload?.fileName, 'template.pdfsurgeon.json');
    const targetPath = path.join(rootDir, fileName);
    await fs.promises.mkdir(rootDir, { recursive: true });
    await fs.promises.writeFile(targetPath, String(payload?.text ?? ''), 'utf8');
    return { savedPath: targetPath, fileName, rootDir };
  });

  ipcMain.handle('pdfsurgeon:read-templates', async () => {
    return readTemplatesFromFolder();
  });

  ipcMain.handle('pdfsurgeon:save-template-file', async (_event, template) => {
    return saveTemplateToFolder(template);
  });

  ipcMain.handle('pdfsurgeon:delete-template-file', async (_event, templateId) => {
    await deleteTemplateFromFolder(String(templateId || ''));
    return { deleted: true };
  });

  ipcMain.handle('pdfsurgeon:write-templates', async (_event, templates) => {
    const list = Array.isArray(templates) ? templates : [];
    for (const tpl of list) {
      await saveTemplateToFolder(tpl);
    }
    const templatesDir = getTemplatesDir();
    return { savedPath: templatesDir, rootDir: getAppRootDir() };
  });

  ipcMain.handle('pdfsurgeon:delete-file-from-root', async (_event, payload) => {
    const rootDir = getAppRootDir();
    const fileName = sanitizeFileName(payload?.fileName, '');
    if (!fileName) throw new Error('Invalid filename.');
    const targetPath = path.join(rootDir, fileName);
    const resolvedTarget = assertInsideDir(rootDir, targetPath);
    try {
      await fs.promises.unlink(resolvedTarget);
      return { deleted: true, fileName, targetPath: resolvedTarget };
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        return { deleted: false, fileName, targetPath: resolvedTarget };
      }
      throw err;
    }
  });

  ipcMain.handle('pdfsurgeon:fetch-url-bytes', async (_event, payload) => {
    const rawUrl = String(payload?.url || '');
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new Error('Invalid PDF URL.');
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Only HTTP/HTTPS URLs are allowed.');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(parsed.toString(), {
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'PDF-Surgeon-Desktop/1.0',
          Accept: 'application/pdf,*/*',
        },
      });
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      const arr = new Uint8Array(await res.arrayBuffer());
      if (arr.byteLength > 55 * 1024 * 1024) {
        throw new Error('File exceeds 55 MB limit.');
      }
      const header = Buffer.from(arr.subarray(0, 5)).toString('ascii');
      if (!header.startsWith('%PDF')) {
        throw new Error('Downloaded file is not a valid PDF document.');
      }
      return arr;
    } finally {
      clearTimeout(timer);
    }
  });

  ipcMain.handle('pdfsurgeon:open-root-folder', async () => {
    const rootDir = getAppRootDir();
    return shell.openPath(rootDir);
  });

  ipcMain.handle('pdfsurgeon:open-templates-folder', async () => {
    const dir = getTemplatesDir();
    await fs.promises.mkdir(dir, { recursive: true });
    return shell.openPath(dir);
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    title: 'PDF Surgeon',
    icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

app.whenReady().then(async () => {
  try {
    await fs.promises.mkdir(getTemplatesDir(), { recursive: true });
  } catch {
    // Ignore mkdir failures
  }
  registerIpcHandlers();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
