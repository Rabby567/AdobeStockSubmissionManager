"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const { createExportPack, parseImportData } = require("./claudeBridge");

test("export pack contains request.json and preview copies", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-bridge-"));
  const templateFolder = path.join(root, "Design 1");
  fs.mkdirSync(templateFolder);
  fs.writeFileSync(path.join(templateFolder, "Preview1.jpg"), "jpeg-bytes");
  fs.writeFileSync(path.join(templateFolder, "Thumbnail.jpg"), "thumb-bytes");

  const result = createExportPack(
    [
      {
        name: "Design 1",
        path: templateFolder,
        templateType: "ait",
        templateSize: "A4",
        pages: "01 Pages",
        title: "Old Title",
        keywords: "ai, generative",
      },
    ],
    root
  );

  assert.equal(result.templateCount, 1);
  assert.equal(result.missingPreviews, 0);
  const request = JSON.parse(
    fs.readFileSync(path.join(result.packPath, "request.json"), "utf8")
  );
  assert.equal(request.templates[0].folderName, "Design 1");
  assert.equal(request.templates[0].templateType, "ait");
  assert.ok(
    fs.existsSync(path.join(result.packPath, request.templates[0].previewFile))
  );
  assert.ok(fs.existsSync(path.join(result.packPath, "README.txt")));
});

test("import accepts keyword arrays and titles list", () => {
  const entries = parseImportData(
    JSON.stringify({
      type: "claude-metadata-result",
      templates: [
        {
          id: "template-1",
          folderName: "Design 1",
          titles: ["Recommended Title", "Alternative Title"],
          keywords: ["ai", "generative", "template", "ait", "flyer"],
        },
      ],
    })
  );
  assert.equal(entries[0].title, "Recommended Title");
  assert.equal(entries[0].keywords, "ai, generative, template, ait, flyer");
  assert.equal(entries[0].keywordCount, 5);
});

test("import rejects invalid files", () => {
  assert.throws(() => parseImportData("not json"), /not valid JSON/);
  assert.throws(
    () => parseImportData(JSON.stringify({ templates: [] })),
    /No templates found/
  );
});

test("export pack includes the main template file", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-bridge-main-"));
  const templateFolder = path.join(root, "Design 9");
  fs.mkdirSync(templateFolder);
  fs.writeFileSync(path.join(templateFolder, "Preview1.jpg"), "jpeg");
  fs.writeFileSync(path.join(templateFolder, "design.ait"), "ait-bytes");

  const result = createExportPack(
    [{ name: "Design 9", path: templateFolder, templateType: "ait", templateFile: "design.ait" }],
    root
  );
  const request = JSON.parse(
    fs.readFileSync(path.join(result.packPath, "request.json"), "utf8")
  );
  assert.ok(request.templates[0].mainFile.endsWith(".ait"));
  assert.ok(
    fs.existsSync(path.join(result.packPath, request.templates[0].mainFile))
  );
});

test("import carries size, pages and colorspace", () => {
  const entries = parseImportData(
    JSON.stringify({
      templates: [
        {
          folderName: "Design 1",
          title: "Some Title",
          keywords: ["ai"],
          templateSize: "A4",
          pages: 6,
          colorspace: "cmyk",
        },
      ],
    })
  );
  assert.equal(entries[0].templateSize, "A4");
  assert.equal(entries[0].pages, "06 Pages");
  assert.equal(entries[0].colorspace, "CMYK");
});

test("findLatestResult finds newest result in pack subfolders", () => {
  const { findLatestResult } = require("./claudeBridge");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-bridge-find-"));
  const pack = path.join(root, "ClaudeMetadataRequest-x");
  fs.mkdirSync(pack);
  const resultFile = path.join(pack, "claude-metadata-result.json");
  fs.writeFileSync(resultFile, "{}");
  const found = findLatestResult(root);
  assert.equal(found.path, resultFile);
  assert.equal(findLatestResult(path.join(root, "missing")), null);
});

test("cleanup deletes only older processed packs, keeps newest two and unprocessed", () => {
  const { cleanupOldPacks } = require("./claudeBridge");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-bridge-clean-"));
  const make = (name, withResult, ageMs) => {
    const dir = path.join(root, name);
    fs.mkdirSync(dir);
    if (withResult) {
      fs.writeFileSync(path.join(dir, "claude-metadata-result.json"), "{}");
    }
    const when = new Date(Date.now() - ageMs);
    fs.utimesSync(dir, when, when);
    return dir;
  };
  const newest = make("ClaudeMetadataRequest-2026-12-15_10-00-00", false, 0);
  const previous = make("ClaudeMetadataRequest-2026-12-15_09-00-00", true, 3600e3);
  const oldDone = make("ClaudeMetadataRequest-2026-12-14_09-00-00", true, 86400e3);
  const oldPending = make("ClaudeMetadataRequest-2026-12-13_09-00-00", false, 2 * 86400e3);
  const other = path.join(root, "My Other Folder");
  fs.mkdirSync(other);

  const deleted = cleanupOldPacks(root, newest);
  assert.deepEqual(deleted, ["ClaudeMetadataRequest-2026-12-14_09-00-00"]);
  assert.ok(fs.existsSync(newest));
  assert.ok(fs.existsSync(previous));
  assert.ok(!fs.existsSync(oldDone));
  assert.ok(fs.existsSync(oldPending));
  assert.ok(fs.existsSync(other));
});

test("export reports byte progress up to 100 percent", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claude-bridge-prog-"));
  const templateDir = path.join(root, "Design 9");
  fs.mkdirSync(templateDir);
  fs.writeFileSync(path.join(templateDir, "Preview1.jpg"), Buffer.alloc(1024, 1));
  fs.writeFileSync(path.join(templateDir, "main.psdt"), Buffer.alloc(9 * 1024 * 1024, 2));
  const events = [];
  const result = createExportPack(
    [{ name: "Design 9", path: templateDir, templateType: "psdt", templateFile: "main.psdt" }],
    root,
    (progress) => events.push(progress)
  );
  assert.equal(result.templateCount, 1);
  assert.ok(events.length > 2);
  assert.equal(events[events.length - 1].percent, 100);
  assert.equal(events[events.length - 1].doneTemplates, 1);
  for (let i = 1; i < events.length; i++) {
    assert.ok(events[i].percent >= events[i - 1].percent);
  }
});
