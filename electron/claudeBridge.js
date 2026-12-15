"use strict";

/**
 * Muse bridge: lets the owner use his personal Muse (in chat) as the
 * AI engine for title/tag generation, without any AI API key.
 *
 *   App  --Export for Muse-->  request pack (request.json + previews)
 *   User sends the pack to Muse in chat / Google Drive
 *   Muse --claude-metadata-result.json-->  user downloads it
 *   App  --Import from Muse-->  titles/keywords fill the Review rows
 *                                (unsaved, user checks, Save to Files)
 */

const fs = require("fs");
const path = require("path");

function safeName(name) {
  return String(name || "template")
    .replace(/[\\/:*?"<>|]/g, "_")
    .trim()
    .slice(0, 80);
}

function createExportPack(templates, outputRoot, onProgress) {
  if (!Array.isArray(templates) || templates.length === 0) {
    throw new Error("No templates to export. Scan a folder first.");
  }

  const stamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .replace("T", "_")
    .slice(0, 19);
  const packPath = path.join(outputRoot, `ClaudeMetadataRequest-${stamp}`);
  const previewsPath = path.join(packPath, "previews");
  const mainFilesPath = path.join(packPath, "mainFiles");
  fs.mkdirSync(previewsPath, { recursive: true });
  fs.mkdirSync(mainFilesPath, { recursive: true });

  // Plan every file copy first so progress can be reported by bytes —
  // a pack with many/large .psdt files takes a while, and the app
  // shows a progress popup so the user can see when export is done.
  const plan = templates.map((item, index) => {
    const id = `template-${index + 1}`;
    let previewSource = "";
    for (const candidate of ["Preview1.jpg", "Thumbnail.jpg"]) {
      const source = path.join(item.path || "", candidate);
      if (item.path && fs.existsSync(source)) {
        previewSource = source;
        break;
      }
    }
    let mainSource = "";
    if (item.path && fs.existsSync(item.path)) {
      const candidates = item.templateFile
        ? [item.templateFile]
        : fs
            .readdirSync(item.path)
            .filter((f) => /\.(ait|psdt|indt)$/i.test(f));
      for (const candidate of candidates) {
        const source = path.join(item.path, candidate);
        if (fs.existsSync(source)) {
          mainSource = source;
          break;
        }
      }
    }
    return { item, id, previewSource, mainSource };
  });

  const totalBytes = plan.reduce(
    (sum, entry) =>
      sum +
      [entry.previewSource, entry.mainSource]
        .filter(Boolean)
        .reduce((acc, file) => acc + fs.statSync(file).size, 0),
    0
  );
  let copiedBytes = 0;
  const report = (doneTemplates, currentName) => {
    if (typeof onProgress === "function") {
      onProgress({
        doneBytes: copiedBytes,
        totalBytes,
        percent:
          totalBytes === 0
            ? 100
            : Math.min(100, Math.round((copiedBytes / totalBytes) * 100)),
        doneTemplates,
        totalTemplates: plan.length,
        currentName,
      });
    }
  };

  const copyWithProgress = (source, destination, doneTemplates, name) => {
    const inFd = fs.openSync(source, "r");
    const outFd = fs.openSync(destination, "w");
    const buffer = Buffer.alloc(4 * 1024 * 1024);
    try {
      let read;
      while ((read = fs.readSync(inFd, buffer, 0, buffer.length, null)) > 0) {
        fs.writeSync(outFd, buffer, 0, read);
        copiedBytes += read;
        report(doneTemplates, name);
      }
    } finally {
      fs.closeSync(inFd);
      fs.closeSync(outFd);
    }
  };

  report(0, "");
  const requestTemplates = plan.map((entry, index) => {
    const { item, id } = entry;
    let previewFile = "";
    if (entry.previewSource) {
      previewFile = `previews/${id}-${safeName(item.name)}.jpg`;
      copyWithProgress(
        entry.previewSource,
        path.join(packPath, previewFile),
        index,
        item.name || id
      );
    }
    let mainFile = "";
    if (entry.mainSource) {
      mainFile = `mainFiles/${id}-${safeName(item.name)}${path.extname(entry.mainSource)}`;
      copyWithProgress(
        entry.mainSource,
        path.join(packPath, mainFile),
        index,
        item.name || id
      );
    }
    report(index + 1, item.name || id);
    return {
      id,
      mainFile,
      folderName: item.name || "",
      folderPath: item.path || "",
      templateType: item.templateType || "",
      templateSize: item.templateSize || "",
      pages: item.pages || "",
      currentTitle: item.title || "",
      currentKeywords: item.keywords || "",
      previewFile,
    };
  });

  const request = {
    type: "claude-metadata-request",
    version: 1,
    createdAt: new Date().toISOString(),
    instructions:
      "For each template, look at its preview image and generate: " +
      "1 recommended title (plus 9 alternatives in titles[]), and exactly 49 " +
      "single-word lowercase keywords, most important first, starting with " +
      "ai, generative, template, <templateType>. Every keyword must be " +
      "design-related and high-volume: buyer search terms for that exact " +
      "design (type, subject, industry, use case, style, colour, format, " +
      "occasion), strongest first, no generic filler. Always include " +
      "3-5 design-style keywords matching the design's real style " +
      "(minimal, minimalism, maximalism, abstract, swiss, editorial, " +
      "bold, playful, vintage, retro, geometric, corporate, elegant, " +
      "futuristic, flat, gradient), placed high in the list, and name " +
      "a defining style in the title too. Titles must be " +
      "SEO-friendly and based on the actual design. Mockup designs: frame " +
      "as mockup in the title and put mockup early in keywords. Exclude " +
      "placeholder/sample/brand text visible in the design. Also read " +
      "each template's mainFile (.ait/.psdt/.indt) and return its real " +
      "artboard size as templateSize (A-series as A4/A3, inches as " +
      "'25 x 25 in', pixels as '1080 x 1920 px'), artboard count as " +
      "pages ('01 Pages'), and colorspace (RGB/CMYK). Return " +
      "claude-metadata-result.json with the same id/folderName/folderPath " +
      "for each template.",
    templates: requestTemplates,
  };

  fs.writeFileSync(
    path.join(packPath, "request.json"),
    JSON.stringify(request, null, 2)
  );

  fs.writeFileSync(
    path.join(packPath, "README.txt"),
    [
      "Claude Metadata Request Pack",
      "============================",
      "",
      "1. Export complete hole Muse (bodda) ke chat e ping dao:",
      "   'export for muse complete'.",
      "   (Bridge folder Drive sync hole pack nijei Drive e jabe;",
      "    boro .psdt hole upload e ektu somoy lagte pare.)",
      "2. Muse prottek preview dekhe title + 49 ta tag baniye",
      "   result ta ei pack folder ei upload kore dibe.",
      "3. Result sync hoye PC te namle app nijei auto-import korbe.",
      "4. Title/tag row te boshe jabe. Check kore 'Save All to Files' dao.",
      "",
    ].join("\n")
  );

  report(plan.length, "");
  return {
    packPath,
    templateCount: requestTemplates.length,
    missingPreviews: requestTemplates.filter((t) => !t.previewFile).length,
  };
}

function normalizePages(pages) {
  if (pages === undefined || pages === null || pages === "") return "";
  const text = String(pages).trim();
  const number = text.match(/^\d+$/);
  if (number) return `${text.padStart(2, "0")} Pages`;
  return text;
}

function normalizeKeywords(keywords) {
  const list = Array.isArray(keywords)
    ? keywords.map((k) => String(k).trim()).filter(Boolean)
    : String(keywords || "")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
  return list.join(", ");
}

/**
 * Parses and validates a claude-metadata-result.json file.
 * Accepts keywords as an array or a comma-separated string, and
 * title either directly or as the first entry of titles[].
 */
function parseImportData(jsonText) {
  let data;
  try {
    data = JSON.parse(jsonText);
  } catch {
    throw new Error("Selected file is not valid JSON.");
  }

  const rawTemplates = Array.isArray(data) ? data : data.templates;
  if (!Array.isArray(rawTemplates) || rawTemplates.length === 0) {
    throw new Error(
      "No templates found in this file. Select the claude-metadata-result.json file Muse gave you."
    );
  }

  const entries = rawTemplates
    .map((entry) => {
      const titles = Array.isArray(entry.titles)
        ? entry.titles.map((t) => String(t).trim()).filter(Boolean)
        : [];
      const title = String(entry.title || titles[0] || "").trim();
      const keywords = normalizeKeywords(entry.keywords);
      return {
        id: String(entry.id || ""),
        folderName: String(entry.folderName || ""),
        folderPath: String(entry.folderPath || ""),
        title,
        titles,
        keywords,
        keywordCount: keywords
          ? keywords.split(",").filter((k) => k.trim()).length
          : 0,
        category: entry.category ? String(entry.category) : "",
        templateSize: String(entry.templateSize || entry.size || "").trim(),
        pages: normalizePages(entry.pages),
        colorspace: entry.colorspace
          ? String(entry.colorspace).trim().toUpperCase()
          : "",
        notes: entry.notes ? String(entry.notes) : "",
      };
    })
    .filter(
      (entry) =>
        entry.title || entry.keywords || entry.templateSize || entry.pages
    );

  if (entries.length === 0) {
    throw new Error("This file contains no titles or keywords to import.");
  }

  return entries;
}

/**
 * Finds the newest claude-metadata-result.json inside the bridge
 * (Google Drive sync) folder, searching the folder itself and its
 * request-pack subfolders. Returns { path, modifiedAt } or null.
 */
function findLatestResult(folder) {
  if (!folder || !fs.existsSync(folder)) return null;
  let latest = null;

  const consider = (filePath) => {
    try {
      const stat = fs.statSync(filePath);
      if (!latest || stat.mtimeMs > latest.modifiedAt) {
        latest = { path: filePath, modifiedAt: stat.mtimeMs };
      }
    } catch {
      // ignore unreadable files
    }
  };

  const walk = (dir, depth) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isFile() && entry.name === "claude-metadata-result.json") {
        consider(full);
      } else if (entry.isDirectory() && depth < 2) {
        walk(full, depth + 1);
      }
    }
  };

  walk(folder, 0);
  return latest;
}

/**
 * Auto-cleanup of old request packs in the bridge folder.
 * Keeps the newest pack (just exported) plus the most recent
 * previous pack, and deletes older packs that already contain a
 * result. Packs without a result are never deleted — Muse may
 * not have processed them yet. Only direct child folders named
 * ClaudeMetadataRequest-<date> are ever touched.
 */
function cleanupOldPacks(folder, keepPackPath) {
  if (!folder || !fs.existsSync(folder)) return [];
  const root = path.resolve(folder);
  const keep = keepPackPath ? path.resolve(keepPackPath) : "";

  const packs = fs
    .readdirSync(root, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        /^ClaudeMetadataRequest-\d{4}-\d{2}-\d{2}_/.test(entry.name)
    )
    .map((entry) => {
      const full = path.join(root, entry.name);
      return {
        name: entry.name,
        path: full,
        modifiedAt: fs.statSync(full).mtimeMs,
        hasResult: fs.existsSync(
          path.join(full, "claude-metadata-result.json")
        ),
      };
    })
    .sort((a, b) => b.modifiedAt - a.modifiedAt);

  // Keep the new pack and the most recent previous pack.
  const keepPaths = new Set();
  if (keep) keepPaths.add(keep);
  for (const pack of packs) {
    if (keepPaths.size >= 2) break;
    keepPaths.add(path.resolve(pack.path));
  }

  const deleted = [];
  for (const pack of packs) {
    if (keepPaths.has(path.resolve(pack.path))) continue;
    if (!pack.hasResult) continue;
    // Safety: only delete direct children of the bridge folder.
    if (path.dirname(path.resolve(pack.path)) !== root) continue;
    try {
      fs.rmSync(pack.path, {
        recursive: true,
        force: true,
        maxRetries: 3,
        retryDelay: 200,
      });
      deleted.push(pack.name);
    } catch {
      // Best effort only: Google Drive for Desktop can lock pack
      // files while syncing (EPERM on Windows). A locked old pack
      // stays for the next export's cleanup — it must never turn
      // a finished export into a failure.
    }
  }
  return deleted;
}

module.exports = {
  createExportPack,
  parseImportData,
  findLatestResult,
  cleanupOldPacks,
};
