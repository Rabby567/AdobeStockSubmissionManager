## AdobeStock Submission Manager v1.1.7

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
