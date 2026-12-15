import type { TemplateItem } from "../../types/template";
import type { CategoryRule } from "../../types/category";
import Button from "../ui/Button";

type Props = {
  item: TemplateItem;
  index: number;
  rules: CategoryRule[];
  updateTemplate: (
    index: number,
    field: keyof TemplateItem,
    value: string
  ) => void;

  isValid: boolean;
  allErrors: string[];
  isDirty: boolean;
  isSaving: boolean;
  onSaveMetadata: () => Promise<void>;
  onEditKeywords: () => void;
};

export default function ReviewCompactCard({
  item,
  isDirty,
  isSaving,
  onSaveMetadata,
  onEditKeywords,
}: Props) {
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e5e7eb",
        borderRadius: "16px",
        padding: "18px",
      }}
    >
      <h3>{item.title}</h3>
      {isDirty && (
        <p style={{ color: "#d97706", fontWeight: 700, fontSize: "13px" }}>
          ● Unsaved changes
        </p>
      )}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
      <Button
        color="blue"
        variant="outline"
        size="sm"
        animated={false}
        onClick={onEditKeywords}
      >
        🏷 Keywords ({item.keywordCount})
      </Button>
      <Button
        color="blue"
        variant={isDirty ? "solid" : "outline"}
        size="sm"
        loadingText="Saving..."
        successText="Saved ✓"
        disabled={!isDirty || isSaving}
        onClick={onSaveMetadata}
      >
        {isDirty ? "💾 Save to Files" : "Saved ✓"}
      </Button>
      </div>
    </div>
  );
}