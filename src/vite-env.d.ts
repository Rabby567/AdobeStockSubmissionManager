type CategoryRule = {
  keyword: string;
  category: string;
};

interface Window {
  electronAPI: {
    selectFolder: () => Promise<string | null>;

    getPathForFile: (file: File) => string;

   scanFolder: (
  folderPath: string
) => Promise<
 {
  name: string;
  path: string;

  thumbnail?: string;

  thumbnailWidth: number;
  thumbnailHeight: number;

  previewWidth: number;
  previewHeight: number;

  thumbnailValid: boolean;
  previewValid: boolean;

  preview?: string;
  hasThumbnail: boolean;
  hasPreview: boolean;

  templateCount: number;
  templateType: string;

  valid: boolean;
  validationErrors: string[];

  keywords: string;
  templateSize: string;
  pages: string;
  comments: string;
  keywordCount: number;

  filename: string;
  title: string;
  category: string;
  colorspace: string;
  templateFile?: string;
  sourceTitle?: string;
  sourceKeywords?: string;
  sourceTemplateSize?: string;
  sourcePages?: string;
}[]
>;

    updateTemplateMetadata: (input: {
      folderPath: string;
      title: string;
      keywords: string;
      templateSize: string;
      pages: string;
    }) => Promise<{
      success: boolean;
      title: string;
      templateFile: string;
      keywords: string;
      keywordCount: number;
      comments: string;
      backupPath: string;
      folderRenamed: boolean;
      folderName: string;
      folderPath: string;
      folderRenameWarning: string;
    }>;

    exportClaudeRequest: (
      templates: object[]
    ) => Promise<{
      packPath: string;
      templateCount: number;
      missingPreviews: number;
      bridgeFolder: string;
      cleanedUp: string[];
    }>;

    getClaudeBridgeFolder: () => Promise<string>;
    chooseClaudeBridgeFolder: () => Promise<string>;
    clearClaudeBridgeFolder: () => Promise<string>;
    checkClaudeResult: () => Promise<{
      path: string;
      modifiedAt: number;
      isNew: boolean;
    } | null>;

    onClaudeExportProgress: (
      callback: (progress: {
        percent: number;
        doneTemplates: number;
        totalTemplates: number;
        currentName: string;
      }) => void
    ) => () => void;
    importClaudeMetadata: () => Promise<
      | {
          id: string;
          folderName: string;
          folderPath: string;
          title: string;
          titles: string[];
          keywords: string;
          keywordCount: number;
          category: string;
          templateSize: string;
          pages: string;
          colorspace: string;
          notes: string;
        }[]
      | null
    >;

    generateExcel: (
      templates: object[]
    ) => Promise<string>;

    generatePackages: (
      templates: object[]
    ) => Promise<string>;

    loadCategoryRules: () =>
      Promise<CategoryRule[]>;

    saveCategoryRules: (
      rules: CategoryRule[]
    ) => Promise<boolean>;

    // ==========================
    // Google Sheet Settings
    // ==========================

    saveGoogleSettings: (
      settings: {
        enabled: boolean;
        scriptUrl: string;
        sheetName: string;
      }
    ) => Promise<boolean>;

    loadGoogleSettings: () =>
      Promise<{
        enabled: boolean;
        scriptUrl: string;
        sheetName: string;
      }>;

   onGoogleProgress: (
      callback: (
        progress: number
      ) => void
    ) => void;

    getDeviceId: () => Promise<string>;

    activateLicense: (
      data: {
        licenseKey: string;
      }
    ) => Promise<{
      success: boolean;
      message?: string;
    }>;

   checkLicense: () => Promise<{
  activated: boolean;
  suspended?: boolean;
  licenseKey?: string;
  deviceId?: string;
  customer?: string;
  email?: string;
  plan?: string;
  expiry?: string;
}>;

 getLicenseInfo: () => Promise<{
  activated: boolean;
  customer: string;
  email: string;
  licenseKey: string;
  deviceId: string;
  plan: string;
  expiry: string;
  activatedOn?: string;
  lastCheck?: string;
  lastOnlineVerification?: string;
}>;
    getVersion: () => string;

     };
}