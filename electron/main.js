console.log("MAIN JS LOADED");
const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  Menu
} = require("electron");

const { autoUpdater } = require("electron-updater");
const path = require("path");
const fs = require("fs");
const { exiftool } = require("exiftool-vendored");
const Store = require("electron-store");

const sizeOf = require("image-size").imageSize;
console.log("IMAGE SIZE =", sizeOf);


const archiver = require("archiver");
const { machineIdSync } = require("node-machine-id");

const {
  registerLicenseIPC,
} = require("./license");

const {
  updateTemplateMetadata,
} = require("./metadataWriter");

const {
  createExportPack,
  parseImportData,
  findLatestResult,
  cleanupOldPacks,
} = require("./claudeBridge");

const {
  detectTemplateInfo,
} = require("./templateInfo");


const LICENSE_SERVER =
  "https://script.google.com/macros/s/AKfycbwc4ixyTUHG6JpY7WFh5gw2f4ZOp0dLnUiucV6r26uU9qRg6lzq-_GusUOVYqbmjOyC/exec";

// Logfile

const logFile = path.join(
  app.getPath("desktop"),
  "updater-log.txt"
);

function writeLog(message) {

  // Production build-এ log লিখবে না
  if (app.isPackaged) {
    return;
  }

  const time = new Date().toLocaleString();

  fs.appendFileSync(
    logFile,
    `[${time}] ${message}\n`
  );

}

// Logfile

function createWindow() {

  const win = new BrowserWindow({
    width: 1600,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: !app.isPackaged
    },
  });

const startUrl = app.isPackaged
  ? `file://${path.join(__dirname, "../dist/index.html")}`
  : "http://localhost:5173";

win.loadURL(startUrl);

if (app.isPackaged) {
    Menu.setApplicationMenu(null);
}


win.webContents.on("before-input-event", (event, input) => {
    if (
        app.isPackaged &&
        (
            input.key === "F12" ||
            (input.control && input.shift && input.key.toUpperCase() === "I") ||
            (input.control && input.shift && input.key.toUpperCase() === "J") ||
            (input.control && input.shift && input.key.toUpperCase() === "C")
        )
    ) {
        event.preventDefault();
    }
});


if (app.isPackaged) {

    win.webContents.on("devtools-opened", () => {

        win.webContents.closeDevTools();

    });

}


console.log("=================================");
console.log("APP IS PACKAGED:", app.isPackaged);
console.log("APP VERSION:", app.getVersion());
console.log("CHECKING FOR UPDATES...");
console.log("=================================");

if (app.isPackaged) {

  console.log("START UPDATE CHECK");

//log 
writeLog("================================");
writeLog("Checking for update...");
writeLog("Current Version: " + app.getVersion());
//log 


  autoUpdater
    .checkForUpdates()
    .then((result) => {
      console.log("CHECK RESULT");
      console.log(result);
    })
    .catch((err) => {
      console.error("CHECK FAILED");
      console.error(err);
    });

}

}

autoUpdater.logger = console;
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;


autoUpdater.on("checking-for-update", () => {
  console.log("EVENT: checking-for-update");
});

autoUpdater.on("update-available", (info) => {

  console.log("EVENT: update-available");

  console.log(info);

  writeLog("UPDATE AVAILABLE");

  writeLog(JSON.stringify(info, null, 2));

});

autoUpdater.on("error", (err) => {

  console.error(err);

  writeLog("UPDATER ERROR");

  writeLog(err.stack || err.toString());

});

autoUpdater.on("update-not-available", (info) => {
  console.log("EVENT: update-not-available", info);
});


autoUpdater.on("download-progress", (progress) => {

  console.log(
    `Downloading ${Math.round(progress.percent)}%`
  );

  writeLog(
    `DOWNLOAD ${progress.percent.toFixed(2)}%`
  );

});

autoUpdater.on("update-downloaded", async (info) => {

  writeLog("DOWNLOAD COMPLETE");
  writeLog(JSON.stringify(info, null, 2));

  let notes = info.releaseNotes || "No release notes.";

// যদি releaseNotes array হয়
if (Array.isArray(notes)) {
  notes = notes
    .map(item => item.note || item)
    .join("\n");
}

// String বানাও
notes = String(notes);

// HTML remove
notes = notes
  .replace(/<[^>]+>/g, "\n")
  .replace(/&nbsp;/g, " ")
  .replace(/&amp;/g, "&")
  .replace(/\n{2,}/g, "\n")
  .trim();

writeLog("========== CLEAN NOTES ==========");
writeLog(notes);

console.log(notes);

  await dialog.showMessageBox({
    type: "info",
    title: `Version ${info.version} Available`,
    message: `Version ${info.version} has been downloaded successfully.`,
    detail: `What's New\n\n${notes}`,
    buttons: ["Restart Now"]
  });

  autoUpdater.quitAndInstall();

});


ipcMain.handle("get-version", () => {
  return app.getVersion();
});



app.whenReady().then(() => {


  console.log("REGISTER LICENSE IPC");

  registerLicenseIPC();

  createWindow();

});

ipcMain.handle(
  "generate-excel",
  async (event, templates) => {




    console.log("===== GENERATE EXCEL CALLED =====");

    const settings = JSON.parse(
  fs.readFileSync(
    path.join(
      app.getPath("userData"),
      "google-settings.json"
    ),
    "utf8"
  )
);



    console.log("GENERATE EXCEL STARTED");
    console.log(templates.length);



    event.sender.send(
  "google-progress",
  10
);

    if (settings.enabled) {

      event.sender.send(
  "google-progress",
  20
);

  try {

  console.log("START FETCH");

  console.log("Google Settings:");
  console.log(settings);

  console.log("Template Count:");
  console.log(templates.length);

  console.log("Sheet:");
  console.log(settings.sheetName);

  console.log("URL:");
  console.log(settings.scriptUrl);


  const uploadTemplates = templates.map((t) => ({
  filename: t.filename,
  title: t.title,
  category: t.category,
  keywords: t.keywords,
  templateSize: t.templateSize,
  colorspace: t.colorspace,
  pages: t.pages,
}));

console.log("Upload Size:");
console.log(JSON.stringify(uploadTemplates).length);

console.log("First Template:");
console.log(uploadTemplates[0]);

console.log("Keys:");
console.log(Object.keys(uploadTemplates[0]));


const response = await fetch(settings.scriptUrl, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    sheetName: settings.sheetName,
    templates: uploadTemplates,
  }),
});


  console.log("Status:", response.status);
  console.log("OK:", response.ok);

  const result = await response.text();


  console.log("Response:");
  console.log(result);


  // Download CSV from Google Sheet

const csvUrl =
  settings.scriptUrl.includes("?")
    ? settings.scriptUrl + "&action=downloadCsv"
    : settings.scriptUrl + "?action=downloadCsv";

console.log("CSV URL:");
console.log(csvUrl);

const csvResponse =
  await fetch(csvUrl);

if (!csvResponse.ok) {

  throw new Error(
    "Failed to download CSV"
  );

}

const csvBuffer =
  Buffer.from(
    await csvResponse.arrayBuffer()
  );

const csvSavePath =
  path.join(
    app.getPath("desktop"),
    "AdobeStockTemplates_MetadataForm_Portal.csv"
  );

fs.writeFileSync(
  csvSavePath,
  csvBuffer
);

console.log("CSV Saved:");
console.log(csvSavePath);

event.sender.send(
  "google-progress",
  100
);

return csvSavePath;


} catch (error) {

  event.sender.send("google-progress", 0);

  console.error(error);

}

}

return true;
  }
);

ipcMain.handle("select-folder", async () => {
  const result = await dialog.showOpenDialog({
    properties: ["openDirectory"],
  });

  if (result.canceled) {
    return null;
  }

  return result.filePaths[0];
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});


ipcMain.handle("scan-folder", async (event, folderPath) => {
  const folders = [];

  if (
    !folderPath ||
    !fs.existsSync(folderPath) ||
    !fs.statSync(folderPath).isDirectory()
  ) {
    return folders;
  }

  // Accept both a parent folder containing template subfolders AND
  // a single template folder itself (e.g. dragged & dropped directly).
  const rootFiles = fs.readdirSync(folderPath);
  const rootIsTemplate =
    rootFiles.includes("Thumbnail.jpg") ||
    rootFiles.includes("Preview1.jpg") ||
    rootFiles.some((file) =>
      [".psdt", ".ait", ".indt"].includes(
        path.extname(file).toLowerCase()
      )
    );

  const items = rootIsTemplate
    ? [{ name: path.basename(folderPath), fullPath: folderPath }]
    : fs
        .readdirSync(folderPath, { withFileTypes: true })
        .filter((item) => item.isDirectory())
        .map((item) => ({
          name: item.name,
          fullPath: path.join(folderPath, item.name),
        }));

  for (const item of items) {
    const templateFolder = item.fullPath;

    const files = fs.readdirSync(templateFolder);
    console.log(item.name);
console.log(files);

    const hasThumbnail = files.includes("Thumbnail.jpg");
    const hasPreview = files.includes("Preview1.jpg");

    const templateFiles = files.filter((file) => {
      const ext = path.extname(file).toLowerCase();

      return [".psdt", ".ait", ".indt"].includes(ext);
    });


    const hasRequiredFiles =
  hasThumbnail &&
  hasPreview &&
  templateFiles.length === 1;


    const title =
  templateFiles.length > 0
    ? path.parse(templateFiles[0]).name
    : item.name;

    console.log("Template File:", templateFiles);
console.log("Generated Title:", title);

    const thumbnailPath = path.join(
  templateFolder,
  "Thumbnail.jpg"
);

const previewPath = path.join(
  templateFolder,
  "Preview1.jpg"
);
let thumbnail = "";
let preview = "";

let thumbnailWidth = 0;
let thumbnailHeight = 0;

let previewWidth = 0;
let previewHeight = 0;



if (hasThumbnail) {

  const imageBuffer =
    fs.readFileSync(thumbnailPath);

  console.log(sizeOf(imageBuffer));

  thumbnail =
    `data:image/jpeg;base64,${imageBuffer.toString("base64")}`;

  const thumbInfo =
    sizeOf(imageBuffer);

  thumbnailWidth =
    thumbInfo.width;

  thumbnailHeight =
    thumbInfo.height;
}

if (hasPreview) {

  const previewBuffer =
    fs.readFileSync(previewPath);

  console.log(sizeOf(previewBuffer));

  preview =
    `data:image/jpeg;base64,${previewBuffer.toString("base64")}`;

  const previewInfo =
    sizeOf(previewBuffer);

  previewWidth =
    previewInfo.width;

  previewHeight =
    previewInfo.height;
}



console.log("Thumbnail Base64:");
console.log(thumbnail.substring(0, 100));



let keywords = "";
let templateSize = "";
let pages = "";
let comments = "";

if (hasThumbnail) {
  try {
    const meta = await exiftool.read(thumbnailPath);

    console.log("META DATA:");
    console.log(meta);

    if (meta.Keywords) {
      keywords = Array.isArray(meta.Keywords)
        ? meta.Keywords.join(", ")
        : meta.Keywords.toString();
    }

    if (meta.XPComment) {
      comments = meta.XPComment.toString();

      const parts = comments.split(",");

templateSize = parts[0]?.trim() || "";
pages = parts[1]?.trim() || "";

    } else {
      pages = "01 Pages";
    }
  } catch (error) {
    console.log("Metadata Read Error:", error);
  }
}


const validationErrors = [];

if (
  hasThumbnail &&
  (
    thumbnailWidth !== 2048 ||
    thumbnailHeight !== 1424
  )
) {
  validationErrors.push(
    "Thumbnail Size Invalid"
  );
}

if (
  hasPreview &&
  (
    previewWidth !== 2048 ||
    previewHeight < 1536 ||
    previewHeight > 6144
  )
) {
  validationErrors.push(
    "Preview Size Invalid"
  );
}


if (!hasRequiredFiles) {

  if (!hasThumbnail) {
    validationErrors.push("Thumbnail.jpg Missing");
  }

  if (!hasPreview) {
    validationErrors.push("Preview1.jpg Missing");
  }

  if (templateFiles.length === 0) {

    console.log(validationErrors);

    validationErrors.push(
      "Missing Template File (.ait/.indt/.psdt)"
    );
  }

  if (templateFiles.length > 1) {

    console.log(validationErrors);

    validationErrors.push(
      "Multiple Template Files Found"
    );
  }

}

if (!keywords) {
  validationErrors.push("Missing Keywords");
}

const keywordCount =
  keywords
    ? keywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean).length
    : 0;

if (keywordCount < 20) {
  validationErrors.push(
    `Keywords Too Low (${keywordCount}/20)`
  );
}

if (keywordCount > 49) {
  validationErrors.push(
    `Keywords Too High (${keywordCount}/49)`
  );
}

if (!templateSize) {
  validationErrors.push("Missing Template Size");
}

if (!pages) {
  validationErrors.push("Missing Pages");
}


const valid = validationErrors.length === 0;

console.log({
  folderName: item.name,
  title,
  filename: title + ".zip",
});

console.log("BEFORE PUSH");
console.log({
  title,
  thumbnailWidth,
  thumbnailHeight,
  previewWidth,
  previewHeight,
});

console.log("FINAL VALID:", valid);
console.log("FINAL ERRORS:", validationErrors);


 // .psdt canvas size/pages/colorspace come straight from the file
 // header when the JPG comments do not already carry them.
 const detectedInfo =
   templateFiles.length > 0
     ? detectTemplateInfo(
         path.join(templateFolder, templateFiles[0])
       )
     : null;
 if (!templateSize && detectedInfo?.templateSize) {
   templateSize = detectedInfo.templateSize;
 }
 if (!pages && detectedInfo?.pages) {
   pages = detectedInfo.pages;
 }

 folders.push({
  name: item.name,
  path: templateFolder,

  thumbnail,
  thumbnailWidth,
  thumbnailHeight,

  previewWidth,
  previewHeight,

  hasThumbnail,
  hasPreview,

  thumbnailValid:
   thumbnailWidth === 2048 &&
   thumbnailHeight === 1424,

  previewValid:
    previewWidth === 2048 &&
    previewHeight >= 1536 &&
    previewHeight <= 6144,

  preview,

  filename: title + ".zip",
  title,
  category: "",
  colorspace: detectedInfo?.colorspace || "",

  templateCount: templateFiles.length,

  templateType:
    templateFiles.length > 0
      ? path.extname(templateFiles[0]).replace(".", "")
      : "",

  templateFile:
    templateFiles.length > 0
      ? templateFiles[0]
      : "",

  sourceTitle: title,
  sourceKeywords: keywords,
  sourceTemplateSize: templateSize,
  sourcePages: pages,

  keywordCount,
  valid,

  validationErrors,

  keywords,
  templateSize,
  pages,
  comments,
});
  }

  return folders;
});


// Save Review-page edits back to the source files:
// title -> main file rename, keywords/size/pages -> JPG metadata.
ipcMain.handle(
  "update-template-metadata",
  async (event, input) => {
    const backupRoot = path.join(
      app.getPath("userData"),
      "metadata-backups"
    );

    return updateTemplateMetadata({
      folderPath: input.folderPath,
      title: input.title,
      keywords: input.keywords,
      templateSize: input.templateSize,
      pages: input.pages,
      backupRoot,
    });
  }
);


// Muse bridge: export a request pack for Muse (chat) and
// import the claude-metadata-result.json Muse returns.
// Claude Bridge folder: a folder inside the user's Google Drive
// for Desktop sync area. Export packs written there upload to
// Drive automatically, and Muse's result file syncs back down.
function bridgeSettingsPath() {
  return path.join(
    app.getPath("userData"),
    "claude-bridge-settings.json"
  );
}

function loadBridgeSettings() {
  try {
    return JSON.parse(
      fs.readFileSync(bridgeSettingsPath(), "utf8")
    );
  } catch {
    return { folder: "", lastImported: "" };
  }
}

function saveBridgeSettings(settings) {
  fs.writeFileSync(
    bridgeSettingsPath(),
    JSON.stringify(settings, null, 2)
  );
}

ipcMain.handle(
  "get-claude-bridge-folder",
  async () => loadBridgeSettings().folder || ""
);

ipcMain.handle(
  "choose-claude-bridge-folder",
  async () => {
    const result = await dialog.showOpenDialog({
      title:
        "Choose a folder inside your Google Drive sync folder",
      properties: ["openDirectory", "createDirectory"],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return loadBridgeSettings().folder || "";
    }
    const settings = loadBridgeSettings();
    settings.folder = result.filePaths[0];
    saveBridgeSettings(settings);
    return settings.folder;
  }
);

ipcMain.handle(
  "clear-claude-bridge-folder",
  async () => {
    const settings = loadBridgeSettings();
    settings.folder = "";
    saveBridgeSettings(settings);
    return "";
  }
);

ipcMain.handle(
  "check-claude-result",
  async () => {
    const { folder, lastImported } = loadBridgeSettings();
    const latest = findLatestResult(folder);
    if (!latest) return null;
    const key = `${latest.path}|${latest.modifiedAt}`;
    return { ...latest, isNew: key !== lastImported };
  }
);

ipcMain.handle(
  "export-claude-request",
  async (event, templates) => {
    const { folder } = loadBridgeSettings();
    const useBridge =
      folder && fs.existsSync(folder);
    const result = createExportPack(
      templates,
      useBridge ? folder : app.getPath("desktop"),
      (progress) => {
        if (!event.sender.isDestroyed()) {
          event.sender.send("claude-export-progress", progress);
        }
      }
    );
    const cleanedUp = useBridge
      ? cleanupOldPacks(folder, result.packPath)
      : [];
    return {
      ...result,
      bridgeFolder: useBridge ? folder : "",
      cleanedUp,
    };
  }
);

ipcMain.handle(
  "import-claude-metadata",
  async () => {
    const settings = loadBridgeSettings();
    const latest = findLatestResult(settings.folder);
    const latestKey = latest
      ? `${latest.path}|${latest.modifiedAt}`
      : "";

    // A fresh result synced down from Google Drive imports
    // automatically; otherwise fall back to picking a file.
    if (latest && latestKey !== settings.lastImported) {
      const entries = parseImportData(
        fs.readFileSync(latest.path, "utf8")
      );
      settings.lastImported = latestKey;
      saveBridgeSettings(settings);
      return entries;
    }

    const result = await dialog.showOpenDialog({
      title: "Select claude-metadata-result.json",
      properties: ["openFile"],
      filters: [
        { name: "Muse metadata JSON", extensions: ["json"] },
      ],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    return parseImportData(
      fs.readFileSync(result.filePaths[0], "utf8")
    );
  }
);

ipcMain.handle(
  "generate-packages",
  async (event, templates) => {

    try {

    let totalTemplates = templates.length;
    let generatedCount = 0;
    let skippedCount = 0;
    let invalidTemplates = [];

    const outputFolder = path.join(
      app.getPath("desktop"),
      "AdobeStockPackages"
    );

    if (!fs.existsSync(outputFolder)) {
      fs.mkdirSync(outputFolder, {
        recursive: true,
      });
    }

    for (const item of templates) {

      console.log("================================");
      console.log("TITLE:", item.title);
      console.log("FILENAME:", item.filename);
      console.log("PATH:", item.path);
      console.log("================================");

      const runtimeErrors = [];

      if (!item.templateSize) {
        runtimeErrors.push("Missing Template Size");
      }

      if (!item.category) {
        runtimeErrors.push("Missing Category");
      }

      if (
        item.validationErrors &&
        item.validationErrors.length > 0
      ) {
        runtimeErrors.push(
          ...item.validationErrors
        );
      }

      if (runtimeErrors.length > 0) {

        skippedCount++;

        invalidTemplates.push({
          title: item.title,
          issues: runtimeErrors.join(", "),
        });

        console.log(
          `SKIPPED: ${item.title}`
        );

        continue;
      }

      let fileName =
        item.filename || item.title;

      if (
        !fileName
          .toLowerCase()
          .endsWith(".zip")
      ) {
        fileName += ".zip";
      }

      const zipPath = path.join(
        outputFolder,
        fileName
      );

      console.log("ZIP:", zipPath);

      const output =
        fs.createWriteStream(zipPath);

        console.log("TYPE:", typeof archiver);
        console.log("VALUE:", archiver);

      const archive = archiver("zip", {
        zlib: {
          level: 9,
        },
      });

      archive.on("error", (err) => {
        throw err;
      });

      archive.pipe(output);

      // ZIP NAME (without extension)
      const zipName = path.parse(fileName).name;

      // Temp Workspace
      const tempRoot = path.join(
        app.getPath("temp"),
        "AdobeStockPackageTemp"
      );

      if (fs.existsSync(tempRoot)) {
        fs.rmSync(tempRoot, {
          recursive: true,
          force: true,
        });
      }

      fs.mkdirSync(tempRoot, {
        recursive: true,
      });

      // Folder that will finally be zipped
      const packageFolder = path.join(
        tempRoot,
        zipName
      );

      fs.mkdirSync(packageFolder);

      const files = fs.readdirSync(item.path);

      for (const file of files) {

        const source = path.join(
          item.path,
          file
        );

        if (
          file.startsWith(".") ||
          !fs.statSync(source).isFile()
        ) {
          continue;
        }

        const ext = path.extname(file).toLowerCase();

        let destination;

        // Rename ONLY template file
        if (
          [
            ".ait",
            ".psdt",
            ".indt",
            ".ai",
            ".psd",
            ".indd",
          ].includes(ext)
        ) {

          destination = path.join(
            packageFolder,
            zipName + ext
          );

          console.log(
            "Template Renamed:",
            zipName + ext
          );

        } else {

          destination = path.join(
            packageFolder,
            file
          );

        }

        fs.copyFileSync(
          source,
          destination
        );

      }

      console.log(
        "ZIP FOLDER:",
        packageFolder
      );

      // ZIP THE WHOLE FOLDER
      archive.directory(
        packageFolder,
        zipName
      );

      await archive.finalize();

      await new Promise((resolve, reject) => {

        output.on(
          "close",
          resolve
        );

        output.on(
          "error",
          reject
        );

      });

      fs.rmSync(tempRoot, {
        recursive: true,
        force: true,
      });

      generatedCount++;

          }

    // Submission Report
    const reportPath = path.join(
      outputFolder,
      "SubmissionReport.txt"
    );

    const reportContent = `
Adobe Stock Submission Report

Generated Date:
${new Date().toLocaleString()}

Total Templates:
${totalTemplates}

Generated:
${generatedCount}

Skipped:
${skippedCount}
`;

    fs.writeFileSync(
      reportPath,
      reportContent
    );

    // Invalid Report
    if (invalidTemplates.length > 0) {

      const invalidPath = path.join(
        outputFolder,
        "InvalidTemplates.txt"
      );

      let invalidContent =
        "INVALID TEMPLATES REPORT\n\n";

      invalidTemplates.forEach((item) => {

        invalidContent +=
          `Title: ${item.title}\n`;

        invalidContent +=
          `Issues: ${item.issues}\n\n`;

      });

      fs.writeFileSync(
        invalidPath,
        invalidContent
      );

    }

    return `
Packages Folder:
${outputFolder}

Total Templates:
${totalTemplates}

Generated:
${generatedCount}

Skipped:
${skippedCount}
`;


} catch (err) {

  console.error("ZIP ERROR");
  console.error(err);

  throw err;

}


  }
);


ipcMain.handle(
  "save-category-rules",
  async (event, rules) => {

    const filePath = path.join(
      app.getPath("userData"),
      "category-rules.json"
    );

    fs.writeFileSync(
      filePath,
      JSON.stringify(
        rules,
        null,
        2
      )
    );

    return true;
  }
);

ipcMain.handle(
  "load-category-rules",
  async () => {

    const filePath = path.join(
      app.getPath("userData"),
      "category-rules.json"
    );

    if (!fs.existsSync(filePath)) {
      return [];
    }

    return JSON.parse(
      fs.readFileSync(
        filePath,
        "utf8"
      )
    );
  }
);

ipcMain.handle(
  "save-google-settings",
  async (event, settings) => {

    const filePath = path.join(
      app.getPath("userData"),
      "google-settings.json"
    );

    fs.writeFileSync(
      filePath,
      JSON.stringify(
        settings,
        null,
        2
      )
    );

    return true;
  }
);

ipcMain.handle(
  "load-google-settings",
  async () => {

    const filePath = path.join(
      app.getPath("userData"),
      "google-settings.json"
    );

    if (!fs.existsSync(filePath)) {
      return {
        enabled: false,
        scriptUrl: "",
        sheetName: "Templates",
      };
    }

    return JSON.parse(
      fs.readFileSync(
        filePath,
        "utf8"
      )
    );
  }
);
