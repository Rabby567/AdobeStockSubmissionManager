console.log("PRELOAD LOADED");
const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  selectFolder: () =>
    ipcRenderer.invoke("select-folder"),

  // Real file-system path of a dropped file/folder (Electron webUtils)
  getPathForFile: (file) =>
    webUtils.getPathForFile(file),

  scanFolder: (folderPath) =>
    ipcRenderer.invoke("scan-folder", folderPath),

  generateExcel: (templates) =>
    ipcRenderer.invoke("generate-excel", templates),

  generatePackages: (templates) =>
    ipcRenderer.invoke(
      "generate-packages",
      templates
    ),

  updateTemplateMetadata: (input) =>
    ipcRenderer.invoke(
      "update-template-metadata",
      input
    ),

  exportClaudeRequest: (templates) =>
    ipcRenderer.invoke(
      "export-claude-request",
      templates
    ),

  onClaudeExportProgress: (callback) => {
    const listener = (_event, progress) => callback(progress);
    ipcRenderer.on("claude-export-progress", listener);
    return () =>
      ipcRenderer.removeListener("claude-export-progress", listener);
  },

  importClaudeMetadata: () =>
    ipcRenderer.invoke(
      "import-claude-metadata"
    ),

  getClaudeBridgeFolder: () =>
    ipcRenderer.invoke("get-claude-bridge-folder"),

  chooseClaudeBridgeFolder: () =>
    ipcRenderer.invoke("choose-claude-bridge-folder"),

  clearClaudeBridgeFolder: () =>
    ipcRenderer.invoke("clear-claude-bridge-folder"),

  checkClaudeResult: () =>
    ipcRenderer.invoke("check-claude-result"),

  loadCategoryRules: () =>
    ipcRenderer.invoke(
      "load-category-rules"
    ),

  saveCategoryRules: (rules) =>
    ipcRenderer.invoke(
      "save-category-rules",
      rules
    ),

    saveGoogleSettings: (settings) =>
  ipcRenderer.invoke(
    "save-google-settings",
    settings
  ),

loadGoogleSettings: () =>
  ipcRenderer.invoke(
    "load-google-settings"
  ),

  onGoogleProgress: (callback) =>
  ipcRenderer.on(
    "google-progress",
    (_, progress) =>
      callback(progress)
  ),

  getDeviceId: () =>
  ipcRenderer.invoke("get-device-id"),

activateLicense: (data) =>
  ipcRenderer.invoke(
    "activate-license",
    data
  ),

checkLicense: () =>
  ipcRenderer.invoke(
    "check-license"
  ),

  getLicenseInfo: () =>
  ipcRenderer.invoke(
    "get-license-info"
  ),

  getVersion: () =>
  ipcRenderer.invoke(
    "get-version"
  ),

});
