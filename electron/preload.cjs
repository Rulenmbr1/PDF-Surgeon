const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pdfSurgeonDesktop', {
  isDesktop: true,
  getRootDir: () => ipcRenderer.invoke('pdfsurgeon:get-root-dir'),
  saveBinaryToRoot: (fileName, bytes) =>
    ipcRenderer.invoke('pdfsurgeon:save-binary-to-root', {
      fileName,
      bytes: bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes),
    }),
  saveTextToRoot: (fileName, text) =>
    ipcRenderer.invoke('pdfsurgeon:save-text-to-root', { fileName, text }),
  readTemplates: () => ipcRenderer.invoke('pdfsurgeon:read-templates'),
  writeTemplates: (templates) =>
    ipcRenderer.invoke('pdfsurgeon:write-templates', templates),
  openRootFolder: () => ipcRenderer.invoke('pdfsurgeon:open-root-folder'),
});
