"use strict";

/**
 * Writes Review-page edits back to the source template files:
 *
 *   Title        -> main template file is renamed to "<Title>.ait/.psdt/.indt"
 *                   AND the template folder itself is renamed to "<Title>",
 *                   so folder name == title. Folder rename is best-effort:
 *                   a name conflict or a locked folder only adds a warning
 *                   to the result, the file save itself still succeeds.
 *   Keywords     -> Tags metadata of Thumbnail.jpg AND Preview1.jpg
 *   Size + Pages -> Comments metadata of both JPGs ("A4, 01 Pages")
 *   Rating       -> 5 stars on both JPGs
 *
 * The JPG format matches the contributor's own files exactly:
 *   - Tags are ONE comma-separated string in XMP dc:subject
 *     ("ai, generative, template, ait, ..."). XPKeywords is NOT used,
 *     because Windows Explorer splits/sorts it and shows semicolons.
 *   - Comments are stored as EXIF XPComment (BYTE type, UTF-16LE --
 *     Explorer ignores XP fields written with any other type),
 *     EXIF UserComment and XMP exif:UserComment.
 *   - No JPG Title field: the title lives in the main file's filename.
 *
 * Only the APP1 (EXIF/XMP) segments of the JPEGs are replaced; the image
 * data itself is never touched. Originals are backed up outside the
 * template folder (so backups never end up inside a submission ZIP),
 * and any failure mid-write rolls the folder back to its original state.
 */

const fs = require("fs");
const path = require("path");

const TEMPLATE_EXTENSIONS = [".ait", ".psdt", ".indt"];
const MAX_KEYWORDS = 49;
const RATING = 5;

// ---------------------------------------------------------------------------
// Normalisation / validation helpers
// ---------------------------------------------------------------------------

function normalizeKeywords(keywords) {
  const list = String(keywords || "")
    .split(",")
    .map((k) => k.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  return list;
}

function normalizePages(pages) {
  const value = String(pages || "").trim().replace(/\s+/g, " ");
  if (!value) return "";
  // "1" / "01" -> "01 Pages"; "01 Pages" stays as typed.
  if (/^\d+$/.test(value)) {
    return `${value.padStart(2, "0")} Pages`;
  }
  return value;
}

function buildComments(templateSize, pages) {
  const size = String(templateSize || "").trim().replace(/\s+/g, " ");
  const pageText = normalizePages(pages);
  if (!size || !pageText) return "";
  return `${size}, ${pageText}`;
}

function validateTitle(title, extension) {
  const clean = String(title || "").trim();
  if (!clean) {
    throw new Error("Title is empty. Type a title before saving to files.");
  }
  if (/[\\/:*?"<>|]/.test(clean)) {
    throw new Error(
      'Title contains characters that cannot be used in a file name (\\ / : * ? " < > |). Remove them and save again.'
    );
  }
  if (/[. ]$/.test(clean)) {
    throw new Error("Title cannot end with a dot or a space (Windows file name rule).");
  }
  if ((clean + extension).length > 255) {
    throw new Error("Title is too long for a Windows file name (max 255 characters including extension).");
  }
  return clean;
}

function validateKeywords(list) {
  if (list.length === 0) {
    throw new Error("Keywords are empty. Add keywords before saving to files.");
  }
  if (list.length > MAX_KEYWORDS) {
    throw new Error(
      `Too many keywords (${list.length}/${MAX_KEYWORDS}). Adobe Stock allows maximum ${MAX_KEYWORDS}.`
    );
  }
  const seen = new Set();
  const duplicates = [];
  for (const keyword of list) {
    const key = keyword.toLowerCase();
    if (seen.has(key)) duplicates.push(keyword);
    seen.add(key);
  }
  if (duplicates.length > 0) {
    throw new Error(`Duplicate keywords: ${[...new Set(duplicates)].join(", ")}`);
  }
}

// ---------------------------------------------------------------------------
// JPEG metadata writing (EXIF + XMP APP1 segments)
// ---------------------------------------------------------------------------

function escapeXml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildXmp(keywordText, comment, rating = RATING) {
  const xmp =
    `<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Adobe XMP Core">\n` +
    `   <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">\n` +
    `      <rdf:Description rdf:about=""\n` +
    `            xmlns:dc="http://purl.org/dc/elements/1.1/"\n` +
    `            xmlns:xmp="http://ns.adobe.com/xap/1.0/"\n` +
    `            xmlns:exif="http://ns.adobe.com/exif/1.0/"\n` +
    `            xmp:Rating="${rating}">\n` +
    `         <dc:subject>\n` +
    `            <rdf:Bag>\n` +
    `               <rdf:li>${escapeXml(keywordText)}</rdf:li>\n` +
    `            </rdf:Bag>\n` +
    `         </dc:subject>\n` +
    `         <exif:UserComment>\n` +
    `            <rdf:Alt>\n` +
    `               <rdf:li xml:lang="x-default">${escapeXml(comment)}</rdf:li>\n` +
    `            </rdf:Alt>\n` +
    `         </exif:UserComment>\n` +
    `      </rdf:Description>\n` +
    `   </rdf:RDF>\n` +
    `</x:xmpmeta>`;
  return Buffer.from(xmp, "utf8");
}

function buildExif(comment, rating = RATING) {
  // TIFF little-endian, IFD0 + ExifIFD.
  // XPComment must be BYTE(1) UTF-16LE or Windows Explorer ignores it.
  const xpComment = Buffer.from(comment + "\0", "utf16le");
  const userComment = Buffer.concat([
    Buffer.from("ASCII\0\0\0", "ascii"),
    Buffer.from(comment, "ascii"),
  ]);

  const headerSize = 8;
  const ifd0Entries = 4; // Rating, RatingPercent, ExifIFD pointer, XPComment
  const ifd0Size = 2 + ifd0Entries * 12 + 4;
  const exifIfdOffset = headerSize + ifd0Size;
  const exifIfdSize = 2 + 12 + 4;
  const userCommentOffset = exifIfdOffset + exifIfdSize;
  const xpCommentOffset =
    userCommentOffset + userComment.length + (userComment.length % 2);

  const totalSize = xpCommentOffset + xpComment.length;
  const tiff = Buffer.alloc(totalSize);

  // Header: "II", 42, IFD0 at offset 8
  tiff.write("II", 0, "ascii");
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(headerSize, 4);

  // IFD0
  let p = headerSize;
  tiff.writeUInt16LE(ifd0Entries, p);
  p += 2;
  const entry = (tag, type, count, valueWriter) => {
    tiff.writeUInt16LE(tag, p);
    tiff.writeUInt16LE(type, p + 2);
    tiff.writeUInt32LE(count, p + 4);
    valueWriter(p + 8);
    p += 12;
  };
  entry(0x4746, 3, 1, (o) => tiff.writeUInt16LE(rating, o)); // Rating
  entry(0x4749, 3, 1, (o) => tiff.writeUInt16LE(99, o)); // RatingPercent (5 stars)
  entry(0x8769, 4, 1, (o) => tiff.writeUInt32LE(exifIfdOffset, o)); // ExifIFD
  entry(0x9c9c, 1, xpComment.length, (o) => tiff.writeUInt32LE(xpCommentOffset, o)); // XPComment
  tiff.writeUInt32LE(0, p); // next IFD

  // ExifIFD: UserComment
  p = exifIfdOffset;
  tiff.writeUInt16LE(1, p);
  tiff.writeUInt16LE(0x9286, p + 2);
  tiff.writeUInt16LE(7, p + 4); // UNDEFINED
  tiff.writeUInt32LE(userComment.length, p + 6);
  tiff.writeUInt32LE(userCommentOffset, p + 10);
  tiff.writeUInt32LE(0, p + 14);

  userComment.copy(tiff, userCommentOffset);
  xpComment.copy(tiff, xpCommentOffset);

  return Buffer.concat([Buffer.from("Exif\0\0", "ascii"), tiff]);
}

function app1Segment(payload) {
  const segment = Buffer.alloc(payload.length + 4);
  segment[0] = 0xff;
  segment[1] = 0xe1;
  segment.writeUInt16BE(payload.length + 2, 2);
  payload.copy(segment, 4);
  return segment;
}

/**
 * Returns a new JPEG buffer with fresh EXIF/XMP metadata.
 * Every non-APP1 segment and all image data are preserved byte for byte.
 */
function writeJpegMetadataBuffer(original, { keywordText, comment, rating = RATING }) {
  if (original.length < 2 || original[0] !== 0xff || original[1] !== 0xd8) {
    throw new Error("File is not a JPEG image.");
  }

  const kept = [];
  let pos = 2;
  while (pos < original.length - 1 && original[pos] === 0xff) {
    const marker = original[pos + 1];
    if (marker === 0xda) break; // SOS: image data starts here
    if (marker === 0xd9) break; // EOI
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      kept.push(original.subarray(pos, pos + 2));
      pos += 2;
      continue;
    }
    const length = original.readUInt16BE(pos + 2);
    if (length < 2 || pos + 2 + length > original.length) {
      throw new Error("JPEG file appears to be damaged (bad segment length).");
    }
    if (marker !== 0xe1) {
      kept.push(original.subarray(pos, pos + 2 + length));
    }
    pos += 2 + length;
  }
  const rest = original.subarray(pos);

  const exifSegment = app1Segment(buildExif(comment, rating));
  const xmpSegment = app1Segment(
    Buffer.concat([
      Buffer.from("http://ns.adobe.com/xap/1.0/\0", "ascii"),
      buildXmp(keywordText, comment, rating),
    ])
  );

  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    exifSegment,
    xmpSegment,
    ...kept,
    rest,
  ]);
}

/** Reads back the Tags/Comments we write, for verification. */
function readJpegMetadataBuffer(buffer) {
  const text = buffer.toString("utf8");
  const subject = text.match(/<dc:subject>[\s\S]*?<rdf:li>([\s\S]*?)<\/rdf:li>/);
  const userComment = text.match(
    /<exif:UserComment>[\s\S]*?<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/
  );
  const unescape = (s) =>
    s
      .replace(/&quot;/g, '"')
      .replace(/&gt;/g, ">")
      .replace(/&lt;/g, "<")
      .replace(/&amp;/g, "&");
  return {
    keywordText: subject ? unescape(subject[1]) : "",
    comment: userComment ? unescape(userComment[1]) : "",
  };
}

// ---------------------------------------------------------------------------
// File operations
// ---------------------------------------------------------------------------

function replaceFileAtomically(filePath, buffer) {
  const tempPath = path.join(
    path.dirname(filePath),
    `.metadata-save-${process.pid}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.tmp`
  );
  try {
    fs.writeFileSync(tempPath, buffer);
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {
      /* ignore cleanup failure */
    }
    throw error;
  }
}

function findTemplateFile(folderPath) {
  const files = fs.readdirSync(folderPath);
  const templateFiles = files.filter((file) =>
    TEMPLATE_EXTENSIONS.includes(path.extname(file).toLowerCase())
  );
  if (templateFiles.length === 0) {
    throw new Error(
      `No main template file (.ait/.psdt/.indt) found in folder: ${folderPath}`
    );
  }
  if (templateFiles.length > 1) {
    throw new Error(
      `Multiple main template files found (${templateFiles.join(", ")}). Keep only one in the folder, then save again.`
    );
  }
  return templateFiles[0];
}


// ---------------------------------------------------------------------------
// Folder rename (folder name == title)
// ---------------------------------------------------------------------------

const WINDOWS_RESERVED_NAMES = new Set([
  "con", "prn", "aux", "nul",
  "com1", "com2", "com3", "com4", "com5", "com6", "com7", "com8", "com9",
  "lpt1", "lpt2", "lpt3", "lpt4", "lpt5", "lpt6", "lpt7", "lpt8", "lpt9",
]);

/**
 * Folder name for a title. Uses the same rules as the main-file rename
 * (validateTitle has already rejected illegal characters and trailing
 * dots/spaces before this is called); reserved Windows device names and
 * over-long names are reported instead of being written to disk.
 */
function folderNameForTitle(cleanTitle) {
  const name = String(cleanTitle || "").trim();
  if (!name) return { folderName: "", warning: "Title is empty, folder was not renamed." };
  if (/[\\/:*?"<>|]/.test(name) || /[. ]$/.test(name)) {
    return {
      folderName: "",
      warning: `Folder was not renamed: "${name}" is not a valid Windows folder name.`,
    };
  }
  if (WINDOWS_RESERVED_NAMES.has(name.toLowerCase())) {
    return {
      folderName: "",
      warning: `Folder was not renamed: "${name}" is a reserved Windows name.`,
    };
  }
  if (name.length > 255) {
    return {
      folderName: "",
      warning: "Folder was not renamed: title is longer than 255 characters.",
    };
  }
  return { folderName: name, warning: "" };
}

/** Pure plan: what should happen to this folder for this title? */
function planFolderRename(folderPath, cleanTitle, fsImpl = fs) {
  const currentName = path.basename(folderPath);
  const { folderName, warning } = folderNameForTitle(cleanTitle);
  if (!folderName) {
    return { action: "skip", folderName: currentName, folderPath, warning };
  }
  const targetPath = path.join(path.dirname(folderPath), folderName);
  if (currentName === folderName) {
    return { action: "same", folderName, folderPath, warning: "" };
  }
  if (
    currentName.toLowerCase() !== folderName.toLowerCase() &&
    fsImpl.existsSync(targetPath)
  ) {
    return {
      action: "conflict",
      folderName: currentName,
      folderPath,
      warning:
        `Files saved, but the folder was NOT renamed: a folder named ` +
        `"${folderName}" already exists next to it. Rename or remove that ` +
        `folder first, then save again.`,
    };
  }
  return { action: "rename", folderName, folderPath: targetPath, warning: "" };
}

/**
 * Best-effort folder rename. Never throws: conflict / locked-folder
 * failures come back as a warning so the file save stays successful.
 */
function renameTemplateFolder(folderPath, cleanTitle, fsImpl = fs) {
  const plan = planFolderRename(folderPath, cleanTitle, fsImpl);
  if (plan.action !== "rename") {
    return {
      folderRenamed: false,
      folderName: plan.folderName,
      folderPath: plan.folderPath,
      folderRenameWarning: plan.warning || "",
    };
  }
  try {
    if (path.basename(folderPath).toLowerCase() === plan.folderName.toLowerCase()) {
      // Case-only rename: go through a temporary name (Windows).
      const tempPath = path.join(
        path.dirname(folderPath),
        `.metadata-folder-rename-${process.pid}-${Date.now()}`
      );
      fsImpl.renameSync(folderPath, tempPath);
      fsImpl.renameSync(tempPath, plan.folderPath);
    } else {
      fsImpl.renameSync(folderPath, plan.folderPath);
    }
  } catch (error) {
    return {
      folderRenamed: false,
      folderName: path.basename(folderPath),
      folderPath,
      folderRenameWarning:
        `Files saved, but the folder could not be renamed to ` +
        `"${plan.folderName}" (${error.message}). Close anything using ` +
        `the folder (Explorer, Illustrator, Photoshop, Drive sync), ` +
        `then save again.`,
    };
  }
  return {
    folderRenamed: true,
    folderName: plan.folderName,
    folderPath: plan.folderPath,
    folderRenameWarning: "",
  };
}

/**
 * Saves one template's edited metadata back to its source files.
 *
 * @param {object} input
 * @param {string} input.folderPath   Template folder (contains the 3 files)
 * @param {string} input.title        Edited title -> main file rename
 * @param {string} input.keywords     Edited comma-separated keywords
 * @param {string} input.templateSize Edited size, e.g. "A4" / "1080 x 1080 px"
 * @param {string} input.pages        Edited pages, e.g. "01 Pages"
 * @param {string} [input.backupRoot] Folder for original-file backups
 *                                    (kept OUTSIDE the template folder)
 */
function updateTemplateMetadata(input) {
  const folderPath = String(input.folderPath || "");
  if (!folderPath || !fs.existsSync(folderPath) || !fs.statSync(folderPath).isDirectory()) {
    throw new Error(`Template folder not found: ${folderPath || "(empty path)"}`);
  }

  const thumbnailPath = path.join(folderPath, "Thumbnail.jpg");
  const previewPath = path.join(folderPath, "Preview1.jpg");
  if (!fs.existsSync(thumbnailPath)) {
    throw new Error("Thumbnail.jpg is missing in this folder, so tags/comments cannot be saved.");
  }
  if (!fs.existsSync(previewPath)) {
    throw new Error("Preview1.jpg is missing in this folder, so tags/comments cannot be saved.");
  }

  const currentTemplateFile = findTemplateFile(folderPath);
  const extension = path.extname(currentTemplateFile).toLowerCase();
  const cleanTitle = validateTitle(input.title, extension);
  const newTemplateFile = cleanTitle + extension;

  const keywordList = normalizeKeywords(input.keywords);
  validateKeywords(keywordList);
  const keywordText = keywordList.join(", ");

  const comments = buildComments(input.templateSize, input.pages);
  if (!comments) {
    throw new Error("Size and Pages are both required for the Comments field.");
  }

  const currentTemplatePath = path.join(folderPath, currentTemplateFile);
  const newTemplatePath = path.join(folderPath, newTemplateFile);
  const needsRename = currentTemplateFile !== newTemplateFile;
  if (
    needsRename &&
    fs.existsSync(newTemplatePath) &&
    currentTemplateFile.toLowerCase() !== newTemplateFile.toLowerCase()
  ) {
    throw new Error(
      `A file named "${newTemplateFile}" already exists in this folder. Rename or remove it first.`
    );
  }

  // Build and verify both JPGs in memory BEFORE touching anything on disk.
  const newThumbnail = writeJpegMetadataBuffer(fs.readFileSync(thumbnailPath), {
    keywordText,
    comment: comments,
  });
  const newPreview = writeJpegMetadataBuffer(fs.readFileSync(previewPath), {
    keywordText,
    comment: comments,
  });
  for (const [label, buffer] of [
    ["Thumbnail.jpg", newThumbnail],
    ["Preview1.jpg", newPreview],
  ]) {
    const check = readJpegMetadataBuffer(buffer);
    if (check.keywordText !== keywordText || check.comment !== comments) {
      throw new Error(`Metadata verification failed for ${label}. Nothing was changed.`);
    }
  }

  // Backup originals outside the template folder.
  let backupPath = "";
  if (input.backupRoot) {
    const stamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .replace("T", "_")
      .slice(0, 19);
    const safeFolderName = path
      .basename(folderPath)
      .replace(/[\\/:*?"<>|]/g, "_");
    backupPath = path.join(input.backupRoot, `${stamp}_${safeFolderName}`);
    fs.mkdirSync(backupPath, { recursive: true });
    fs.copyFileSync(thumbnailPath, path.join(backupPath, "Thumbnail.jpg"));
    fs.copyFileSync(previewPath, path.join(backupPath, "Preview1.jpg"));
    fs.copyFileSync(currentTemplatePath, path.join(backupPath, currentTemplateFile));
  }

  let renamed = false;
  try {
    replaceFileAtomically(thumbnailPath, newThumbnail);
    replaceFileAtomically(previewPath, newPreview);

    if (needsRename) {
      if (currentTemplateFile.toLowerCase() === newTemplateFile.toLowerCase()) {
        // Case-only rename: go through a temporary name (Windows).
        const tempPath = path.join(
          folderPath,
          `.metadata-rename-${process.pid}-${Date.now()}${extension}`
        );
        fs.renameSync(currentTemplatePath, tempPath);
        fs.renameSync(tempPath, newTemplatePath);
      } else {
        fs.renameSync(currentTemplatePath, newTemplatePath);
      }
      renamed = true;
    }

    // Final verification from disk.
    for (const filePath of [thumbnailPath, previewPath]) {
      const check = readJpegMetadataBuffer(fs.readFileSync(filePath));
      if (check.keywordText !== keywordText || check.comment !== comments) {
        throw new Error(
          `Saved metadata could not be verified in ${path.basename(filePath)}.`
        );
      }
    }
    if (!fs.existsSync(newTemplatePath)) {
      throw new Error("Main template file rename could not be verified.");
    }
  } catch (error) {
    // Roll back so the folder is never left half-updated.
    try {
      if (backupPath) {
        fs.copyFileSync(path.join(backupPath, "Thumbnail.jpg"), thumbnailPath);
        fs.copyFileSync(path.join(backupPath, "Preview1.jpg"), previewPath);
      }
      if (renamed && fs.existsSync(newTemplatePath) && !fs.existsSync(currentTemplatePath)) {
        fs.renameSync(newTemplatePath, currentTemplatePath);
      }
    } catch {
      /* rollback is best-effort; original error is reported below */
    }
    throw new Error(
      `Could not save metadata to files: ${error.message}` +
        (backupPath ? ` Original files were restored from backup: ${backupPath}` : "")
    );
  }

  // File save + verification succeeded. Now rename the folder itself to
  // the title (best-effort: conflict/locked folder = warning, not failure).
  const folderResult = renameTemplateFolder(folderPath, cleanTitle);

  return {
    success: true,
    title: cleanTitle,
    templateFile: newTemplateFile,
    keywords: keywordText,
    keywordCount: keywordList.length,
    comments,
    backupPath,
    folderRenamed: folderResult.folderRenamed,
    folderName: folderResult.folderName,
    folderPath: folderResult.folderPath,
    folderRenameWarning: folderResult.folderRenameWarning,
  };
}

module.exports = {
  MAX_KEYWORDS,
  normalizeKeywords,
  normalizePages,
  buildComments,
  writeJpegMetadataBuffer,
  readJpegMetadataBuffer,
  folderNameForTitle,
  planFolderRename,
  renameTemplateFolder,
  updateTemplateMetadata,
};
