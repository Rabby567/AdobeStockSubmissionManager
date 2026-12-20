import Layout from "../components/Layout";
import toast from "react-hot-toast";
import AssetValidationReport from "../components/review/AssetValidationReport";
import AssetValidationCard from "../components/review/AssetValidationCard";
import { useTemplateStore } from "../store/useTemplateStore";
import { useState, useEffect } from "react";
import ReviewHeader from "../components/review/ReviewHeader";
import GoogleUploadCard from "../components/review/GoogleUploadCard";
import ReviewDesktopCard from "../components/review/ReviewDesktopCard";
import { useSubmissionStore } from "../store/submissionStore";
import Button from "../components/ui/Button";

import {
  detectCategory
} from "../services/categoryDetector";
import {
  validateTemplate
} from "../services/validationEngine";
import {
  isMetadataDirty
} from "../services/metadataDirty";

import ReviewCompactCard from "../components/review/ReviewCompactCard";
import KeywordEditorModal from "../components/review/KeywordEditorModal";


import {
  useCategoryStore
} from "../store/useCategoryStore";

export default function Review() {
  const rules =
  useCategoryStore(
    (state) => state.rules
  );

  const templates = useTemplateStore(
    (state) => state.templates
  );

  const updateTemplate = useTemplateStore(
    (state) => state.updateTemplate
  );

  const removeTemplate =
  useTemplateStore(
    (state) => state.removeTemplate
  );

  const markMetadataSaved =
  useTemplateStore(
    (state) => state.markMetadataSaved
  );

  const [savingIndex, setSavingIndex] =
  useState<number | null>(null);

  const [savingAll, setSavingAll] =
  useState(false);

  const [keywordEditorIndex, setKeywordEditorIndex] =
  useState<number | null>(null);

  const [exportProgress, setExportProgress] = useState<{
    percent: number;
    doneTemplates: number;
    totalTemplates: number;
    currentName: string;
    status: "exporting" | "done" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = window.electronAPI.onClaudeExportProgress(
      (progress) => {
        setExportProgress((prev) =>
          prev && prev.status === "exporting"
            ? { ...prev, ...progress }
            : prev
        );
      }
    );
    return unsubscribe;
  }, []);

  const updateFilenamePrefix =
useTemplateStore(
(state)=>state.updateFilenamePrefix
);

  const [googleProgress, setGoogleProgress] =
  useState(0);

  const [isCompact, setIsCompact] =
  useState(window.innerWidth < 1450);

  const [showAssetReport, setShowAssetReport] =
  useState(false);

  const [previewItem, setPreviewItem] = useState<{
  thumbnail?: string;
  preview?: string;
} | null>(null);
  

const setTemplates =
  useTemplateStore(
    (state) => state.setTemplates
  );

  const {
  date,
  batchNumber,
  setDate,
  setBatchNumber,
} = useSubmissionStore();


  useEffect(() => {

  window.electronAPI
    .onGoogleProgress(
      (progress) => {

        setGoogleProgress(
          progress
        );

      }
    );

}, []);

useEffect(() => {
  const handleResize = () => {
    setIsCompact(
      window.innerWidth < 1450
    );
  };

  window.addEventListener(
    "resize",
    handleResize
  );

  return () =>
    window.removeEventListener(
      "resize",
      handleResize
    );
}, []);


// Write one template's edits back to its source files:
// title -> main file + folder rename, keywords/size/pages -> JPG metadata.
const notifySaveResult = (
  result: {
    templateFile: string;
    folderRenamed?: boolean;
    folderName?: string;
    folderRenameWarning?: string;
  },
  prefix: string
) => {
  toast.success(
    result.folderRenamed
      ? `${prefix}: ${result.templateFile} (folder renamed to "${result.folderName}")`
      : `${prefix}: ${result.templateFile}`
  );
  if (result.folderRenameWarning) {
    toast(result.folderRenameWarning, { icon: "⚠️", duration: 8000 });
  }
};
const saveMetadataToFiles = async (index: number) => {
  const item = templates[index];
  if (!item || !isMetadataDirty(item)) return;

  setSavingIndex(index);
  try {
    const result =
      await window.electronAPI.updateTemplateMetadata({
        folderPath: item.path,
        title: item.title,
        keywords: item.keywords,
        templateSize: item.templateSize,
        pages: item.pages,
      });

    markMetadataSaved(index, result);
    notifySaveResult(result, "Saved to files");
  } catch (error) {
    console.error(error);
    toast.error(
      error instanceof Error
        ? error.message
        : "Failed to save metadata to files"
    );
    throw error;
  } finally {
    setSavingIndex(null);
  }
};


// Keyword popup: Apply only updates the Review row (then Save to Files
// writes it), Apply & Save writes straight to the source files.
const applyKeywords = (index: number, keywords: string) => {
  updateTemplate(index, "keywords", keywords);
};

const applyKeywordsAndSave = async (index: number, keywords: string) => {
  const item = templates[index];
  if (!item) return;

  updateTemplate(index, "keywords", keywords);
  setSavingIndex(index);
  try {
    const result =
      await window.electronAPI.updateTemplateMetadata({
        folderPath: item.path,
        title: item.title,
        keywords,
        templateSize: item.templateSize,
        pages: item.pages,
      });

    markMetadataSaved(index, result);
    notifySaveResult(result, "Keywords saved to files");
  } catch (error) {
    console.error(error);
    toast.error(
      error instanceof Error
        ? error.message
        : "Failed to save keywords to files"
    );
    throw error;
  } finally {
    setSavingIndex(null);
  }
};

const dirtyCount = templates.filter(isMetadataDirty).length;

const saveAllMetadataToFiles = async () => {
  const dirtyIndexes = templates
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => isMetadataDirty(item))
    .map(({ index }) => index);

  if (dirtyIndexes.length === 0) return;

  setSavingAll(true);
  let saved = 0;
  let failed = 0;

  for (const index of dirtyIndexes) {
    try {
      await saveMetadataToFiles(index);
      saved++;
    } catch {
      failed++;
    }
  }

  setSavingAll(false);

  if (failed > 0) {
    toast.error(
      `Saved ${saved} template(s), ${failed} failed. Check the red messages.`
    );
    throw new Error("Some templates failed to save");
  }

  toast.success(`All ${saved} template(s) saved to files`);
};



// Muse bridge: export a request pack to send to Muse in chat,
// then import the result JSON Muse returns (no AI API key needed).
const exportClaudeRequest = async () => {
  setExportProgress({
    percent: 0,
    doneTemplates: 0,
    totalTemplates: templates.length,
    currentName: "",
    status: "exporting",
    message: "",
  });
  try {
    const result =
      await window.electronAPI.exportClaudeRequest(templates);
    const message = result.bridgeFolder
      ? `Export complete ✅ ${result.templateCount} ta template pack Drive folder e geche${
          result.cleanedUp.length > 0
            ? ` (purano ${result.cleanedUp.length} ta pack cleanup hoise)`
            : ""
        }. Drive sync "Up to date" hole Muse (bodda) ke ping dao: "export for muse complete" — result ashle app nijei auto-import korbe.`
      : `Export complete ✅ Request pack ready on Desktop: ${result.packPath} — zip kore Muse ke pathao`;
    setExportProgress({
      percent: 100,
      doneTemplates: result.templateCount,
      totalTemplates: result.templateCount,
      currentName: "",
      status: "done",
      message,
    });
    toast.success("Export complete — Muse ke ping dao");
  } catch (error) {
    console.error(error);
    const message =
      error instanceof Error ? error.message : "Export failed";
    setExportProgress((prev) => ({
      percent: prev?.percent ?? 0,
      doneTemplates: prev?.doneTemplates ?? 0,
      totalTemplates: prev?.totalTemplates ?? templates.length,
      currentName: "",
      status: "error",
      message,
    }));
    toast.error(message);
    throw error;
  }
};

const importClaudeMetadata = async () => {
  try {
    const entries =
      await window.electronAPI.importClaudeMetadata();
    if (!entries) return;

    let matched = 0;
    const unmatched: string[] = [];

    for (const entry of entries) {
      const index = templates.findIndex(
        (item) =>
          (entry.folderPath && item.path === entry.folderPath) ||
          (entry.folderName && item.name === entry.folderName)
      );

      if (index === -1) {
        unmatched.push(entry.folderName || entry.id || "unknown");
        continue;
      }

      if (entry.title) {
        updateTemplate(index, "title", entry.title);
      }
      if (entry.keywords) {
        updateTemplate(index, "keywords", entry.keywords);
      }
      if (entry.category) {
        updateTemplate(index, "category", entry.category);
      }
      if (entry.templateSize) {
        updateTemplate(index, "templateSize", entry.templateSize);
      }
      if (entry.pages) {
        updateTemplate(index, "pages", entry.pages);
      }
      if (entry.colorspace) {
        updateTemplate(index, "colorspace", entry.colorspace);
      }
      matched++;
    }

    if (matched > 0) {
      toast.success(
        `${matched} template(s) updated from Muse — check kore Save All to Files dao`
      );
    }
    if (unmatched.length > 0) {
      toast.error(
        `Match hoy nai: ${unmatched.join(", ")} — folder scan kore abar try koro`
      );
    }
    if (matched === 0) {
      throw new Error("No matching templates");
    }
  } catch (error) {
    console.error(error);
    if (
      error instanceof Error &&
      error.message !== "No matching templates"
    ) {
      toast.error(error.message);
    }
    throw error;
  }
};

// Auto-import: watch the Drive sync folder and import Muse's
// result by itself as soon as it syncs down (no click needed).
// Save All to Files stays manual so the user checks first.
useEffect(() => {
  let seenKey = "";
  let importing = false;
  const check = async () => {
    if (importing || templates.length === 0) return;
    try {
      const result =
        await window.electronAPI.checkClaudeResult();
      if (result?.isNew) {
        const key = `${result.path}|${result.modifiedAt}`;
        if (key !== seenKey) {
          seenKey = key;
          importing = true;
          toast.success(
            "🤖 Muse result esheche — auto import hocche",
            { duration: 6000 }
          );
          try {
            await importClaudeMetadata();
          } catch {
            // import handler already reported the problem
          } finally {
            importing = false;
          }
        }
      }
    } catch {
      // bridge folder not set or unreadable; stay quiet
    }
  };
  check();
  const timer = setInterval(check, 15000);
  return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [templates.length]);

const generateExcel = async () => {
  

  try {
  
      await window.electronAPI.generateExcel(
        templates
      );

    toast.success("CSV generated successfully");
  } catch (error) {
    console.error(error);
    toast.error("Failed to generate CSV");
  }
};


const generatePackages = async () => {
  try {

    
      await window.electronAPI
        .generatePackages(
          templates
        );

    toast.success(
  "ZIP packages created successfully"
);

  } catch (error) {
    console.error(error);

    toast.error(
  "Failed to generate ZIP packages"
);
  }
};

const redetectCategories = () => {

  const updatedTemplates = templates.map((item) => {

    const category = detectCategory(item.title, rules);

    const updatedItem = {
      ...item,
      category,
    };

    return {
      ...updatedItem,
      validationErrors: validateTemplate(updatedItem),
    };

  });

  setTemplates(updatedTemplates);

  toast.success("Categories updated successfully");
};

const saveSubmissionSettings = () => {

if (!date || !batchNumber) {

toast.error(
"Date and Batch Number required"
);

return;

}

updateFilenamePrefix(
date,
batchNumber
);

toast.success(
"Submission Settings Updated"
);

};
  

  return (
    <Layout>
    <div
      style={{
         width: "100%",
        maxWidth: "100%",
      }}
    >
 
<ReviewHeader
  onGenerateExcel={generateExcel}
  onGeneratePackages={generatePackages}
  onSaveAllMetadata={saveAllMetadataToFiles}
  dirtyCount={dirtyCount}
  savingAll={savingAll}
  onExportClaude={exportClaudeRequest}
  onImportClaude={importClaudeMetadata}
  templateCount={templates.length}
/>

<div
  style={{
    display: "grid",
    gridTemplateColumns: "1.35fr 1.9fr 1fr",
    gap: "24px",
    marginTop: "30px",
    alignItems: "stretch",
  }}
>



<div
style={{
background:"#fff",
borderRadius:"18px",
padding:"24px",
boxShadow:"0 8px 24px rgba(0,0,0,.06)",
display:"flex",
flexDirection:"column",
justifyContent:"space-between"
}}
>

<h3>Submission Settings</h3>

<div
  style={{
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "14px",
    marginTop: "10px",
  }}
>

  <div>
    <label>Date</label>

    <input
      value={date}
      onChange={(e) => setDate(e.target.value)}
      style={{
        width: "100%",
        height: "42px",
        padding: "0 12px",
        marginTop: "6px",
        border: "1px solid #d1d5db",
        borderRadius: "10px",
        fontSize: "14px",
      }}
    />
  </div>

  <div>
    <label>Batch Number</label>

    <input
      value={batchNumber}
      onChange={(e) => setBatchNumber(e.target.value)}
      style={{
        width: "100%",
        height: "42px",
        padding: "0 12px",
        marginTop: "6px",
        border: "1px solid #d1d5db",
        borderRadius: "10px",
        fontSize: "14px",
      }}
    />
  </div>

</div>

<div
  style={{
    marginTop: "18px",
    width: "100%",
  }}
>
  <Button
  color="blue"
  variant="solid"
  size="md"
  fullWidth
  onClick={saveSubmissionSettings}
  loadingText="Saving..."
  successText="Saved"
>
  💾 Save Changes
</Button>
</div>



</div>

<GoogleUploadCard
    progress={googleProgress}
    onRedetect={redetectCategories}
/>

<AssetValidationCard
    templates={templates}
    onViewReport={() =>
        setShowAssetReport(true)
    }
/>

</div>


<div
  style={{
    background: "#fff",
    borderRadius: "18px",
    padding: "24px",
    marginTop: "24px",
    boxShadow: "0 8px 24px rgba(0,0,0,.06)",
    overflowX: "auto",
  }}
>


<div
  style={{
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "18px",
  }}
>
  <h2
    style={{
      margin: 0,
      fontSize: "22px",
      fontWeight: 700,
      color: "#1f2937",
    }}
  >
    Review Templates
  </h2>

  <div
    style={{
      background: "#eef4ff",
      color: "#2563eb",
      padding: "8px 16px",
      borderRadius: "999px",
      fontWeight: 700,
      fontSize: "14px",
    }}
  >
    {templates.length} Templates
  </div>
</div>

{!isCompact && (
  <div
    style={{
      display: "grid",
      gridTemplateColumns:
      "6% 23% 6% 9% 7% 7% 16% 8% 10%",
      gap: "14px",
      alignItems: "center",
      padding: "14px 18px",
      background: "#f8fafc",
      borderBottom: "2px solid #e5e7eb",
      fontSize: "13px",
      fontWeight: 700,
      color: "#6b7280",
      textTransform: "uppercase",
      letterSpacing: ".5px",
    }}
  >
    
    <div>Preview</div>
    <div>Title</div>
    <div>Category</div>
    <div>Size</div>
    <div>Pages</div>
    <div>Color</div>
    <div>Keywords</div>
    <div>Status</div>
    <div>Action</div>
  </div>
)}


<div
  style={{
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  }}
>
  {templates.map((item, index) => {
  const allErrors = validateTemplate(item);

  const isValid = allErrors.length === 0;

  return isCompact ? (
  <ReviewCompactCard
    key={index}
    item={item}
    index={index}
    rules={rules}
    updateTemplate={updateTemplate}
    isValid={isValid}
    allErrors={allErrors}
    isDirty={isMetadataDirty(item)}
    isSaving={savingIndex === index || savingAll}
    onSaveMetadata={() => saveMetadataToFiles(index)}
    onEditKeywords={() => setKeywordEditorIndex(index)}
  />
) : (
  <ReviewDesktopCard
    key={index}
    item={item}
    index={index}
    rules={rules}
    updateTemplate={updateTemplate}
    removeTemplate={removeTemplate}
    isValid={isValid}
    allErrors={allErrors}
    isDirty={isMetadataDirty(item)}
    isSaving={savingIndex === index || savingAll}
    onSaveMetadata={() => saveMetadataToFiles(index)}
    onEditKeywords={() => setKeywordEditorIndex(index)}
  onPreview={() => {
  setPreviewItem({
    thumbnail: item.thumbnail,
    preview: item.preview,
  });
}}
  />
);
  })}
</div>

  
</div>

    </div>


    {previewItem && (
  <div
    onClick={() => setPreviewItem(null)}
    style={{
      position: "fixed",
      inset: 0,
      background: "rgba(0, 0, 0, 0.75)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 9999,
      padding: "30px",
    }}
  >
<div
  onClick={(e) => e.stopPropagation()}
  style={{
    position: "relative",
    width: "100%",
    maxWidth: "1600px",
    height: "90vh",
    background: "#fff",
    borderRadius: "18px",
    padding: "24px",
    overflowY: "auto",
    boxSizing: "border-box",
    boxShadow: "0 20px 60px rgba(0,0,0,.35)",
  }}
>

      {/* Close Button */}
      <button
        onClick={() => setPreviewItem(null)}
        style={{
  position: "absolute",
  top: "14px",
  right: "14px",
  width: "38px",
  height: "38px",
  borderRadius: "50%",
  border: "none",
  background: "#ef4444",
  color: "#fff",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  margin: 0,
  fontSize: "22px",
  fontWeight: 500,
  lineHeight: 1,
  cursor: "pointer",
  zIndex: 10,
}}
      >
        ×
      </button>

      <h2
        style={{
          marginTop: 0,
          marginBottom: "20px",
          color: "#111827",
        }}
      >
        Preview
      </h2>

      {/* Thumbnail */}
      {previewItem.thumbnail && (
        <div style={{ marginBottom: "24px" }}>
          <h3
            style={{
              marginBottom: "10px",
              color: "#374151",
            }}
          >
            Thumbnail
          </h3>

          <div
            style={{
              background: "#f3f4f6",
              borderRadius: "12px",
              padding: "15px",
              display: "flex",
              justifyContent: "center",
            }}
          >
            <img
  src={previewItem.thumbnail}
  alt="Thumbnail"
  style={{
    width: "100%",
    height: "auto",
    display: "block",
    objectFit: "contain",
    borderRadius: "8px",
  }}
/>
          </div>
        </div>
      )}

      {/* Preview */}
      {previewItem.preview && (
        <div>
          <h3
            style={{
              marginBottom: "10px",
              color: "#374151",
            }}
          >
            Preview
          </h3>

          <div
            style={{
              background: "#f3f4f6",
              borderRadius: "12px",
              padding: "15px",
              display: "flex",
              justifyContent: "center",
            }}
          >
           <img
  src={previewItem.preview}
  alt="Preview"
  style={{
    width: "100%",
    height: "auto",
    display: "block",
    objectFit: "contain",
    borderRadius: "8px",
  }}
/>
          </div>
        </div>
      )}

    </div>
  </div>
)}




    {keywordEditorIndex !== null &&
      templates[keywordEditorIndex] && (
        <KeywordEditorModal
          key={keywordEditorIndex}
          title={templates[keywordEditorIndex].title}
          templateType={templates[keywordEditorIndex].templateType}
          initialKeywords={templates[keywordEditorIndex].keywords}
          onClose={() => setKeywordEditorIndex(null)}
          onApply={(keywords) =>
            applyKeywords(keywordEditorIndex, keywords)
          }
          onApplyAndSave={(keywords) =>
            applyKeywordsAndSave(keywordEditorIndex, keywords)
          }
        />
      )}

    {showAssetReport && (
  <AssetValidationReport
    templates={templates}
    onClose={() => setShowAssetReport(false)}
  />
)}

    
{exportProgress && (
  <div
    style={{
      position: "fixed",
      inset: 0,
      background: "rgba(15,23,42,.55)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1000,
    }}
  >
    <div
      style={{
        background: "#fff",
        borderRadius: "18px",
        padding: "28px",
        width: "min(480px, 92vw)",
        boxShadow: "0 24px 60px rgba(0,0,0,.25)",
      }}
    >
      <h3 style={{ margin: "0 0 6px" }}>
        {exportProgress.status === "done"
          ? "✅ Export Complete"
          : exportProgress.status === "error"
            ? "❌ Export Failed"
            : "🤖 Exporting for Muse..."}
      </h3>
      <p style={{ margin: "0 0 16px", color: "#475569", fontSize: "14px" }}>
        {exportProgress.status === "exporting"
          ? `${exportProgress.doneTemplates} / ${exportProgress.totalTemplates} template${
              exportProgress.currentName
                ? ` — ${exportProgress.currentName}`
                : ""
            }`
          : exportProgress.message}
      </p>
      <div
        style={{
          height: "14px",
          borderRadius: "999px",
          background: "#e2e8f0",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${exportProgress.percent}%`,
            borderRadius: "999px",
            background:
              exportProgress.status === "error" ? "#dc2626" : "#2563eb",
            transition: "width .25s ease",
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: "10px",
          fontSize: "14px",
          fontWeight: 600,
        }}
      >
        <span>{exportProgress.percent}%</span>
        <span>
          {exportProgress.doneTemplates} / {exportProgress.totalTemplates}
        </span>
      </div>
      {exportProgress.status !== "exporting" && (
        <button
          onClick={() => setExportProgress(null)}
          style={{
            marginTop: "20px",
            width: "100%",
            height: "44px",
            border: "none",
            borderRadius: "12px",
            background: "#2563eb",
            color: "#fff",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Close
        </button>
      )}
    </div>
  </div>
)}

</Layout>
  );
}