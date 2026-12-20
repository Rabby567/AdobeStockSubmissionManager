# Changelog

## 1.1.8 — 2026-12-20 (folder rename on save)

- **Folder renamed to the title on save** — pressing **Save to Files**
  (or **Save All to Files**) now renames the template folder itself to
  the title as well as the main .ait/.psdt/.indt file, so folder name
  and template title are always the same. If a folder with that name
  already exists next to it, or the folder is locked by another app,
  the files still save and a warning explains why the folder kept its
  old name — nothing is overwritten or merged.

## 1.1.7 — 2026-12-15

A big upgrade from v1.1.6 — metadata editing now writes back to your
source files, keywords get a proper editor, and an AI bridge
(Export/Import for Muse) generates titles, keywords, size, pages
and colorspace for you.

### New features

- **Save Review edits back to source files** — edit Title, Keywords,
  Size or Pages on the Review page and press **Save to Files**
  (per template) or **Save All to Files**. The title renames the main
  .ait/.psdt/.indt file, keywords are written to both Thumbnail.jpg
  and Preview1.jpg as one comma-separated Tags line, Size + Pages go
  to both JPGs' Comments (e.g. `A4, 01 Pages`), and a 5-star Rating
  is set. Originals are backed up outside the template folder, every
  save is re-read and verified, and failures roll back safely.
- **Keyword editor popup** — click Keywords to open a popup where
  every keyword is a numbered chip (first 10 highlighted as the most
  important on Adobe Stock). Delete a whole keyword with one click on
  its ×, drag chips to reorder, add keywords one by one or paste a
  comma-separated list. Duplicates and more than 49 keywords are
  refused, with a live counter (e.g. 46 / 49). Apply to Review, or
  Apply & Save to Files directly.
- **Drag & Drop scanning** — drop a parent folder, a single template
  folder, or several template folders onto the Dashboard to scan
  them. Select Folder still works as before.
- **AI bridge — Export for Muse / Import from Muse** — export a
  request pack (preview images + main template files) and get back
  SEO-friendly titles, exactly 49 design-related high-volume
  keywords (including design-style tags such as minimal, swiss,
  abstract, editorial), plus real artboard size, page count and
  colorspace read from the main file. Import fills the Review rows
  as unsaved changes for you to check before Save All to Files.
  No AI API key needed.
- **Google Drive sync folder** — pick a Claude Bridge folder inside
  Google Drive for Desktop in Settings; export packs upload
  automatically and results sync back down and **auto-import**
  into the Review page. Old export packs are cleaned up
  automatically (newest two kept; a pack without a result is never
  deleted, and a Drive-locked pack can no longer fail an export).
- **Export progress popup** — exporting shows a progress bar with
  percentage, template count and the design currently copying, then
  an "Export Complete" message. Useful for large packs with big
  .psdt files.
- **.psdt auto-detection** — scanning a .psdt template now fills
  Size, Pages and Colorspace from the PSD header when the JPG
  comments are empty.

### Improvements & fixes

- Keyword validation now enforces Adobe Stock's real limit of
  **49 keywords** (was 50) and flags duplicate keywords.
- Title validation flags titles over 200 characters and characters
  that are invalid in Windows filenames.
- ZIP packaging skips subfolders and hidden/temp files so backups
  can never end up inside a submission package.
- `.env` is now excluded via `.gitignore` (with `.env.example`
  added), so secrets cannot be pushed to GitHub by accident.
- VS Code launch config added — press F5 to run the app in dev mode.
- User Guide updated for the new features.
- 15 automated tests cover the metadata writer, the AI bridge
  export/import/cleanup/progress, and PSD template detection.

---

### Development builds before the 1.1.7 release

## 1.2.7 — 2026-12-15

### Design-style keywords in pack instructions
- Export pack instructions now require 3-5 design-style
  keywords matching the design's real style (minimal,
  minimalism, maximalism, abstract, swiss, editorial, bold,
  playful, vintage, retro, geometric, corporate, elegant,
  futuristic, flat, gradient), placed high in the list.

## 1.2.6 — 2026-12-15

### Cleanup can no longer fail an export
- Old-pack cleanup is now best-effort: if Google Drive for
  Desktop locks an old pack while syncing (EPERM on Windows),
  that pack is skipped and retried on the next export instead
  of turning a completed export into "Export Failed".

## 1.2.5 — 2026-12-15

### Export progress popup
- Clicking Export for Muse now opens a progress popup with a
  byte-based progress bar, percentage and template count, so
  large packs (many/big .psdt files) show exactly how far the
  export is. When it reaches 100% the popup says export is
  complete and reminds you to ping Muse in chat
  ("export for muse complete") — the result still auto-imports
  when it syncs back. The pack instructions now also carry the
  design-related, high-volume keyword rule.

## 1.2.4 — 2026-12-15

### Old pack auto-cleanup
- Exporting to the Claude Bridge folder now cleans up old
  request packs automatically: the new pack and the most recent
  previous pack are kept, older packs that already have a
  result are deleted (Drive sync removes the cloud copies too,
  freeing space from large .psdt main files).
- Packs without a result are never deleted, so a pack Muse has
  not processed yet is always safe.

## 1.2.3 — 2026-12-15

### Auto-import from Muse
- The Review page now watches the Claude Bridge (Drive sync)
  folder and imports Muse's result automatically as soon as it
  syncs down — no Import click needed. A toast announces it.
- Save All to Files stays manual, so titles/tags are checked
  before anything is written to the source files.
- Combined with Muse checking Drive on a schedule, the loop is
  now: Export for Muse -> (automatic) -> rows filled -> check
  -> Save All to Files.

## 1.2.2 — 2026-12-14

### Google Drive sync for the Claude Bridge
- Settings now has a **Claude Bridge folder** picker. Choose a
  folder inside Google Drive for Desktop (e.g.
  `G:\My Drive\Claude Bridge`).
- Export for Muse writes the request pack into that folder, so
  Google Drive uploads it automatically — no manual upload.
- When Muse's result syncs back down, the Review page shows a
  "Muse result ready" toast, and Import from Muse picks the
  newest result up automatically (no file picking, no download).
- Without a bridge folder, export still goes to the Desktop and
  import still asks for a file, as before.

## 1.2.1 — 2026-12-14

### Muse bridge now carries size, pages and colorspace
- Export for Muse now also copies each template's main file
  (.ait/.psdt/.indt) into the request pack, so Muse can read the
  real artboard size, page count and colorspace from it.
- Import from Muse now fills Size, Pages and Color as well as
  Title and Keywords.
- Scanning a .psdt now auto-fills Size/Pages/Colorspace from the
  PSD header when the JPG comments are empty.

## 1.2.0 — 2026-12-14

### Added: Muse bridge (AI title/tags without an API key)
- Review header now has **🤖 Export for Muse** and
  **📥 Import from Muse** buttons.
- Export creates a `ClaudeMetadataRequest-<date>` folder on the
  Desktop with `request.json` + preview images + README. Send it
  (zipped) to Muse in chat or via Google Drive.
- Muse returns `claude-metadata-result.json` with a title
  (plus alternatives) and exactly 49 keywords per template, in
  the usual format. Import fills the matching Review rows as
  unsaved changes — check them, then Save All to Files.
- This uses the owner's personal Muse as the AI engine, so no
  AI API key or per-template API cost is needed. It is a
  personal-use workflow, not something shipped to customers.

## 1.1.9 — 2026-12-14

### Added: Drag & Drop on Dashboard
- Template folders can now be dragged from File Explorer and
  dropped onto the Dashboard drop zone (it highlights while
  dragging). The Select Folder button still works as before.
- You can drop the parent folder containing template subfolders,
  one template folder directly, or several template folders at
  once — duplicates are ignored.
- Scanning a single template folder directly also works with
  Select Folder now.

### Changed
- Removed the "exactly 49 keywords" warning text from the keyword
  popup (the `46 / 49` counter at the top still shows the count).

## 1.1.8 — 2026-12-14

### Added: Keyword editor popup
- Clicking the Keywords field on the Review page now opens a popup
  showing **all keywords as chips**, so nothing is hidden.
- Every chip has a **× button** — one click deletes the whole
  keyword, no letter-by-letter editing.
- Chips show their position number; the first 10 (most important
  on Adobe Stock) are highlighted blue, and chips can be
  **dragged to change their order**.
- Add new keywords in the popup (Enter key, or paste several
  comma-separated at once). Duplicates and anything beyond the
  49-keyword maximum are refused with an explanation.
- Live counter (`47 / 49`) plus warnings when the count is not
  exactly 49 or the first four keywords are not
  `ai, generative, template, <filetype>`.
- **Apply to Review** puts the edited keywords back in the row
  (then Save to Files writes them); **Apply & Save to Files**
  writes them straight into Thumbnail.jpg + Preview1.jpg.

## 1.1.7 — 2026-12-14

### Added: Save Review edits back to source files
- Review page rows now track unsaved changes. Editing **Title, Keywords,
  Size or Pages** shows "● Unsaved changes" and enables a per-row
  **💾 Save to Files** button; the header has **Save All to Files (n)**.
- Saving writes back to exactly where the app collected the data:
  - **Title** → the main template file is renamed to
    `<Title>.ait` / `.psdt` / `.indt`
  - **Keywords** → Tags metadata of **Thumbnail.jpg and Preview1.jpg**
    (one comma-separated string, same format as before)
  - **Size + Pages** → Comments metadata of both JPGs
    (e.g. `A4, 01 Pages`, `1080 x 1080 px, 06 Pages`)
  - **Rating** → 5 stars is set on both JPGs
- Category and Colorspace stay CSV-only fields (they are not stored
  in the source files).
- Safety: originals are backed up to the app data folder
  (`metadata-backups/`) before every save — never inside the template
  folder, so backups cannot end up in a submission ZIP. Writes are
  verified by re-reading the files, and any failure rolls the folder
  back to its original state. Existing files are never overwritten.
- New `electron/metadataWriter.js` (pure Node, no Electron dependency)
  with tests: run `npm test`.

### Changed
- Keyword validation now uses the Adobe Stock maximum of **49**
  (was 50) and flags duplicate keywords.
- Title validation flags titles over 200 characters and characters
  that cannot be used in a Windows file name.
- ZIP packaging skips subfolders and hidden/temp files instead of
  failing or including them.
- `.env` is now in `.gitignore`; `.env.example` documents the
  required variable names. Keep your existing `.env` when updating —
  it is not included in source zips anymore.

## 1.1.6

- Previous release: license gate, folder scan, metadata validation,
  category auto-detect, Google Sheet CSV, ZIP packages with reports.
