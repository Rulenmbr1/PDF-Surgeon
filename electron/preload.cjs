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
  deleteFileFromRoot: (fileName) =>
    ipcRenderer.invoke('pdfsurgeon:delete-file-from-root', { fileName }),
  fetchUrlBytes: (url) =>
    ipcRenderer.invoke('pdfsurgeon:fetch-url-bytes', { url }),
  readTemplates: () => ipcRenderer.invoke('pdfsurgeon:read-templates'),
  saveTemplateFile: (template) =>
    ipcRenderer.invoke('pdfsurgeon:save-template-file', template),
  deleteTemplateFile: (templateId) =>
    ipcRenderer.invoke('pdfsurgeon:delete-template-file', templateId),
  writeTemplates: (templates) =>
    ipcRenderer.invoke('pdfsurgeon:write-templates', templates),
  getTemplatesDir: () => ipcRenderer.invoke('pdfsurgeon:get-templates-dir'),
  openRootFolder: () => ipcRenderer.invoke('pdfsurgeon:open-root-folder'),
  openTemplatesFolder: () => ipcRenderer.invoke('pdfsurgeon:open-templates-folder'),
});
