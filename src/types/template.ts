export type TemplateItem = {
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

  // Actual main template file name in the folder (e.g. "Title.ait")
  templateFile?: string;

  // Values as last read from / saved to the source files.
  // Review compares edits against these to show "Unsaved changes".
  sourceTitle?: string;
  sourceKeywords?: string;
  sourceTemplateSize?: string;
  sourcePages?: string;
  category: string;
  colorspace: string;
  hasThumbnail: boolean;
  hasPreview: boolean;
};