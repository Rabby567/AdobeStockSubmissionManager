"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

const {
  buildComments,
  readJpegMetadataBuffer,
  folderNameForTitle,
  planFolderRename,
  renameTemplateFolder,
  updateTemplateMetadata,
} = require("./metadataWriter");

function minimalJpeg() {
  // SOI + APP0 (JFIF) + SOS + fake scan data + EOI.
  // The metadata writer only rewrites APP1 segments, so this is enough
  // to prove image data is preserved byte for byte.
  const app0 = Buffer.concat([
    Buffer.from([0xff, 0xe0, 0x00, 0x10]),
    Buffer.from("JFIF\0\x01\x01\0\0\x01\0\x01\0\0", "ascii"),
  ]);
  const sosAndData = Buffer.concat([
    Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00]),
    Buffer.from([0x11, 0x22, 0x33, 0x44]),
    Buffer.from([0xff, 0xd9]),
  ]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sosAndData]);
}

function makeTemplateFolder() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "metadata-writer-"));
  const folder = path.join(root, "Design 1");
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, "Thumbnail.jpg"), minimalJpeg());
  fs.writeFileSync(path.join(folder, "Preview1.jpg"), minimalJpeg());
  fs.writeFileSync(path.join(folder, "Old Title.ait"), "template-bytes");
  return { root, folder, backupRoot: path.join(root, "backups") };
}

const validInput = (folder, backupRoot) => ({
  folderPath: folder,
  title: "New Flyer Template with Bold Design",
  keywords: "ai, generative, template, ait, flyer, bold",
  templateSize: "A4",
  pages: "01 Pages",
  backupRoot,
});

test("saves title rename + tags + comments to source files", () => {
  const { root, folder, backupRoot } = makeTemplateFolder();
  const result = updateTemplateMetadata(validInput(folder, backupRoot));

  assert.equal(result.templateFile, "New Flyer Template with Bold Design.ait");
  // Folder itself is renamed to the title
  assert.equal(result.folderRenamed, true);
  assert.equal(result.folderName, "New Flyer Template with Bold Design");
  assert.equal(
    result.folderPath,
    path.join(root, "New Flyer Template with Bold Design")
  );
  assert.equal(result.folderRenameWarning, "");
  assert.ok(!fs.existsSync(folder));
  const savedFolder = result.folderPath;
  assert.ok(fs.existsSync(path.join(savedFolder, result.templateFile)));
  assert.ok(!fs.existsSync(path.join(savedFolder, "Old Title.ait")));
  assert.equal(
    fs.readFileSync(path.join(savedFolder, result.templateFile), "utf8"),
    "template-bytes"
  );

  for (const name of ["Thumbnail.jpg", "Preview1.jpg"]) {
    const buffer = fs.readFileSync(path.join(savedFolder, name));
    const meta = readJpegMetadataBuffer(buffer);
    assert.equal(meta.keywordText, "ai, generative, template, ait, flyer, bold");
    assert.equal(meta.comment, "A4, 01 Pages");
    // Image scan data preserved
    assert.ok(buffer.includes(Buffer.from([0x11, 0x22, 0x33, 0x44])));
    // No XPKeywords-style semicolon list, no JPG title
    assert.ok(!buffer.toString("utf8").includes("dc:title"));
  }

  // Backup lives outside the template folder and holds the originals
  assert.ok(result.backupPath.startsWith(backupRoot));
  assert.ok(fs.existsSync(path.join(result.backupPath, "Old Title.ait")));
  assert.deepEqual(fs.readdirSync(savedFolder).sort(), [
    "New Flyer Template with Bold Design.ait",
    "Preview1.jpg",
    "Thumbnail.jpg",
  ]);
});

test("pages typed as a number are normalised", () => {
  assert.equal(buildComments("1080 x 1080 px", "6"), "1080 x 1080 px, 06 Pages");
  assert.equal(buildComments("A3", "01 Pages"), "A3, 01 Pages");
});

test("invalid title changes nothing", () => {
  const { folder, backupRoot } = makeTemplateFolder();
  assert.throws(
    () =>
      updateTemplateMetadata({
        ...validInput(folder, backupRoot),
        title: "Bad: Title?",
      }),
    /cannot be used in a file name/
  );
  assert.ok(fs.existsSync(path.join(folder, "Old Title.ait")));
});

test("more than 49 keywords is rejected", () => {
  const { folder, backupRoot } = makeTemplateFolder();
  const keywords = Array.from({ length: 50 }, (_, i) => `tag${i}`).join(", ");
  assert.throws(
    () => updateTemplateMetadata({ ...validInput(folder, backupRoot), keywords }),
    /Too many keywords \(50\/49\)/
  );
});

test("duplicate keywords are rejected", () => {
  const { folder, backupRoot } = makeTemplateFolder();
  assert.throws(
    () =>
      updateTemplateMetadata({
        ...validInput(folder, backupRoot),
        keywords: "ai, generative, template, ait, flyer, Flyer",
      }),
    /Duplicate keywords/
  );
});

test("existing destination file is never overwritten", () => {
  const { folder, backupRoot } = makeTemplateFolder();
  fs.writeFileSync(
    path.join(folder, "New Flyer Template with Bold Design.ait"),
    "other"
  );
  // Now there are two template files, which is itself an error...
  assert.throws(
    () => updateTemplateMetadata(validInput(folder, backupRoot)),
    /Multiple main template files/
  );
});

test("folder already named as the title is a no-op", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "metadata-writer-"));
  const folder = path.join(root, "New Flyer Template with Bold Design");
  fs.mkdirSync(folder);
  fs.writeFileSync(path.join(folder, "Thumbnail.jpg"), minimalJpeg());
  fs.writeFileSync(path.join(folder, "Preview1.jpg"), minimalJpeg());
  fs.writeFileSync(
    path.join(folder, "New Flyer Template with Bold Design.ait"),
    "template-bytes"
  );
  const result = updateTemplateMetadata(
    validInput(folder, path.join(root, "backups"))
  );
  assert.equal(result.folderRenamed, false);
  assert.equal(result.folderName, "New Flyer Template with Bold Design");
  assert.equal(result.folderPath, folder);
  assert.equal(result.folderRenameWarning, "");
  assert.ok(fs.existsSync(path.join(folder, "Thumbnail.jpg")));
});

test("existing target folder is never overwritten; save still succeeds with warning", () => {
  const { root, folder, backupRoot } = makeTemplateFolder();
  const conflict = path.join(root, "New Flyer Template with Bold Design");
  fs.mkdirSync(conflict);
  fs.writeFileSync(path.join(conflict, "keep-me.txt"), "other template");

  const result = updateTemplateMetadata(validInput(folder, backupRoot));

  // File save succeeded inside the original folder...
  assert.equal(result.success, true);
  assert.equal(result.folderRenamed, false);
  assert.equal(result.folderPath, folder);
  assert.match(result.folderRenameWarning, /already exists/);
  assert.ok(
    fs.existsSync(path.join(folder, "New Flyer Template with Bold Design.ait"))
  );
  const meta = readJpegMetadataBuffer(
    fs.readFileSync(path.join(folder, "Thumbnail.jpg"))
  );
  assert.equal(meta.comment, "A4, 01 Pages");
  // ...and the other folder is untouched
  assert.equal(
    fs.readFileSync(path.join(conflict, "keep-me.txt"), "utf8"),
    "other template"
  );
});

test("folder name sanitising follows the file-name rules", () => {
  assert.equal(
    folderNameForTitle("Clean Title Template").folderName,
    "Clean Title Template"
  );
  assert.equal(folderNameForTitle("Bad: Title?").folderName, "");
  assert.match(folderNameForTitle("Bad: Title?").warning, /not a valid/);
  assert.equal(folderNameForTitle("Trailing dot.").folderName, "");
  assert.equal(folderNameForTitle("CON").folderName, "");
  assert.match(folderNameForTitle("CON").warning, /reserved/);
  assert.equal(folderNameForTitle("x".repeat(256)).folderName, "");
});

test("locked folder rename failure is a warning, not a throw", () => {
  const { folder } = makeTemplateFolder();
  const lockedFs = {
    existsSync: fs.existsSync,
    renameSync: () => {
      const error = new Error("EPERM: operation not permitted");
      error.code = "EPERM";
      throw error;
    },
  };
  const result = renameTemplateFolder(
    folder,
    "New Flyer Template with Bold Design",
    lockedFs
  );
  assert.equal(result.folderRenamed, false);
  assert.equal(result.folderPath, folder);
  assert.match(result.folderRenameWarning, /could not be renamed/);
  assert.ok(fs.existsSync(folder));
});

test("planFolderRename reports same / rename / conflict", () => {
  const { root, folder } = makeTemplateFolder();
  assert.equal(planFolderRename(folder, "Design 1").action, "same");
  assert.equal(planFolderRename(folder, "Another Title").action, "rename");
  fs.mkdirSync(path.join(root, "Another Title"));
  const plan = planFolderRename(folder, "Another Title");
  assert.equal(plan.action, "conflict");
  assert.match(plan.warning, /already exists/);
});
