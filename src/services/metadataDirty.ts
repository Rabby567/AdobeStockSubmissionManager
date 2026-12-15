import type { TemplateItem } from "../types/template";

function normalizeKeywords(keywords: string | undefined): string {
  return (keywords || "")
    .split(",")
    .map((k) => k.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join(", ");
}

function normalizePages(pages: string | undefined): string {
  const value = (pages || "").trim().replace(/\s+/g, " ");
  if (/^\d+$/.test(value)) {
    return `${value.padStart(2, "0")} Pages`;
  }
  return value;
}

/**
 * True when the Review-page values differ from what is currently
 * stored in the source files (main file name + JPG metadata),
 * i.e. there is something for "Save to Files" to write.
 */
export function isMetadataDirty(item: TemplateItem): boolean {
  return (
    item.title.trim() !== (item.sourceTitle ?? item.title).trim() ||
    normalizeKeywords(item.keywords) !==
      normalizeKeywords(item.sourceKeywords ?? item.keywords) ||
    item.templateSize.trim() !==
      (item.sourceTemplateSize ?? item.templateSize).trim() ||
    normalizePages(item.pages) !==
      normalizePages(item.sourcePages ?? item.pages)
  );
}
