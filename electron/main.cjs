const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const TEMPLATES_DB_FILE = 'pdf-surgeon-templates.json';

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

function sanitizeFileName(rawName, fallback) {
  const base = path.basename(String(rawName || fallback || 'output.pdf'));
  const clean = base.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
  return clean || fallback || 'output.pdf';
}

function registerIpcHandlers() {
  ipcMain.handle('pdfsurgeon:get-root-dir', () => {
    return getAppRootDir();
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
    const rootDir = getAppRootDir();
    const targetPath = path.join(rootDir, TEMPLATES_DB_FILE);
    try {
      const raw = await fs.promises.readFile(targetPath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  ipcMain.handle('pdfsurgeon:write-templates', async (_event, templates) => {
    const rootDir = getAppRootDir();
    const targetPath = path.join(rootDir, TEMPLATES_DB_FILE);
    await fs.promises.mkdir(rootDir, { recursive: true });
    await fs.promises.writeFile(
      targetPath,
      JSON.stringify(Array.isArray(templates) ? templates : [], null, 2),
      'utf8'
    );
    return { savedPath: targetPath, rootDir };
  });

  ipcMain.handle('pdfsurgeon:open-root-folder', async () => {
    const rootDir = getAppRootDir();
    return shell.openPath(rootDir);
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    title: 'PDF Surgeon',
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

app.whenReady().then(() => {
  registerIpcHandlers();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
