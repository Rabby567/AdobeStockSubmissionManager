import { styles } from "./reviewStyles";
import Button from "../ui/Button";

type ReviewHeaderProps = {
  onGenerateExcel: () => void;
  onGeneratePackages: () => void;
  onSaveAllMetadata: () => Promise<void>;
  dirtyCount: number;
  savingAll: boolean;
  onExportClaude: () => Promise<void>;
  onImportClaude: () => Promise<void>;
  templateCount: number;
};

export default function ReviewHeader({
  onGenerateExcel,
  onGeneratePackages,
  onSaveAllMetadata,
  dirtyCount,
  savingAll,
  onExportClaude,
  onImportClaude,
  templateCount,
}: ReviewHeaderProps) {
  return (
    <div style={styles.headerCard}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "20px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1
            style={{
              margin: 0,
              fontSize: "36px",
              fontWeight: 700,
              color: "#1f2937",
            }}
          >
            Review Templates
          </h1>

          <p
            style={{
              marginTop: "10px",
              color: "#6b7280",
              fontSize: "16px",
            }}
          >
            Review scanned templates before generating Excel and ZIP packages.
            Edit title, keywords, size or pages, then Save to Files to update
            the main file, the folder name and JPG metadata.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <Button
  color="blue"
  variant="outline"
  size="lg"
  loadingText="Saving..."
  successText="Saved ✓"
  disabled={dirtyCount === 0 || savingAll}
  onClick={onSaveAllMetadata}
>
  {dirtyCount > 0
    ? `💾 Save All to Files (${dirtyCount})`
    : "💾 Save All to Files"}
</Button>

          <Button
  color="blue"
  variant="outline"
  size="lg"
  loadingText="Exporting..."
  successText="Exported ✓"
  disabled={templateCount === 0}
  onClick={onExportClaude}
>
  🤖 Export for Muse
</Button>

          <Button
  color="green"
  variant="outline"
  size="lg"
  loadingText="Importing..."
  successText="Imported ✓"
  disabled={templateCount === 0}
  onClick={onImportClaude}
>
  📥 Import from Muse
</Button>

          <Button
  color="blue"
  variant="solid"
  size="lg"
  loadingText="Generating..."
  successText="Done"
  onClick={onGenerateExcel}
>
  Generate CSV
</Button>

          <Button
  color="green"
  variant="solid"
  size="xl"
  loadingText="Generating..."
  successText="Done"
  onClick={onGeneratePackages}
>
  Generate ZIP Packages
</Button>

        </div>
      </div>
    </div>
  );
}