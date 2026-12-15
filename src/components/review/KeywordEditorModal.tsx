import { useEffect, useRef, useState } from "react";
import Button from "../ui/Button";
import {
  MAX_KEYWORDS,
  addKeywords,
  expectedFirstKeywords,
  firstKeywordsMatch,
  joinKeywords,
  parseKeywords,
} from "../../services/keywordEditor";
import "./KeywordEditorModal.css";

type Props = {
  title: string;
  templateType: string;
  initialKeywords: string;
  onClose: () => void;
  onApply: (keywords: string) => void;
  onApplyAndSave: (keywords: string) => Promise<void>;
};

/**
 * Popup keyword editor: every keyword is a chip with a × button,
 * so one click deletes the whole keyword (no letter-by-letter editing).
 * Chips can be dragged to change their order.
 */
export default function KeywordEditorModal({
  title,
  templateType,
  initialKeywords,
  onClose,
  onApply,
  onApplyAndSave,
}: Props) {
  const [list, setList] = useState<string[]>(() =>
    parseKeywords(initialKeywords)
  );
  const [newKeyword, setNewKeyword] = useState("");
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const deleteKeyword = (index: number) => {
    setList((current) => current.filter((_, i) => i !== index));
    setMessage("");
  };

  const handleAdd = () => {
    if (!newKeyword.trim()) return;
    const result = addKeywords(list, newKeyword);
    setList(result.list);

    const notes: string[] = [];
    if (result.duplicates.length > 0) {
      notes.push(`Already exists: ${result.duplicates.join(", ")}`);
    }
    if (result.overflow.length > 0) {
      notes.push(
        `Maximum ${MAX_KEYWORDS} keywords — not added: ${result.overflow.join(", ")}`
      );
    }
    setMessage(notes.join(" · "));
    if (result.added.length > 0) setNewKeyword("");
    inputRef.current?.focus();
  };

  const handleDrop = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) return;
    setList((current) => {
      const next = [...current];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleApply = () => {
    onApply(joinKeywords(list));
    onClose();
  };

  const handleApplyAndSave = async () => {
    setIsSaving(true);
    try {
      await onApplyAndSave(joinKeywords(list));
      onClose();
    } catch (error) {
      // Error toast is shown by the caller; keep the popup open
      // so the edits are not lost, and rethrow so the button
      // does not show a false "Saved" state.
      setIsSaving(false);
      throw error;
    }
    setIsSaving(false);
  };

  const countOk = list.length === MAX_KEYWORDS;
  const firstOk = firstKeywordsMatch(list, templateType);
  const expectedFirst = expectedFirstKeywords(templateType).join(", ");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit keywords"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        padding: "30px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "900px",
          maxHeight: "90vh",
          overflowY: "auto",
          background: "#fff",
          borderRadius: "20px",
          padding: "28px",
          boxSizing: "border-box",
          boxShadow: "0 20px 60px rgba(0,0,0,.35)",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "16px",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: "24px", color: "#1f2937" }}>
              🏷 Edit Keywords
            </h2>
            <p
              title={title}
              style={{
                margin: "6px 0 0",
                color: "#6b7280",
                fontSize: "14px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {title}
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span
              style={{
                padding: "6px 14px",
                borderRadius: "999px",
                fontWeight: 700,
                fontSize: "14px",
                background: countOk ? "#dcfce7" : "#fef3c7",
                color: countOk ? "#15803d" : "#b45309",
              }}
            >
              {list.length} / {MAX_KEYWORDS}
            </span>
            <button
              onClick={onClose}
              aria-label="Close keyword editor"
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                border: "none",
                background: "#ef4444",
                color: "#fff",
                fontSize: "20px",
                lineHeight: 1,
                cursor: "pointer",
                padding: 0,
              }}
            >
              ×
            </button>
          </div>
        </div>

        <p style={{ color: "#6b7280", fontSize: "13px", margin: "14px 0 0" }}>
          × button e click korlei full keyword delete hobe. Chip drag kore
          order change kora jabe. Prothom 10 ta keyword (nil) Adobe Stock e
          sobcheye beshi important.
        </p>

        {/* Keyword chips */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "9px",
            marginTop: "18px",
            padding: "18px",
            border: "1px solid #e5e7eb",
            borderRadius: "14px",
            background: "#f9fafb",
            maxHeight: "44vh",
            overflowY: "auto",
          }}
        >
          {list.length === 0 && (
            <span style={{ color: "#9ca3af", fontSize: "14px" }}>
              No keywords yet. Add keywords below.
            </span>
          )}
          {list.map((keyword, index) => (
            <span
              key={`${keyword}-${index}`}
              className={[
                "keyword-chip",
                index < 10 ? "important" : "",
                dragIndex === index ? "dragging" : "",
                dragOverIndex === index ? "drag-over" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragEnd={() => {
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverIndex(index);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(index);
              }}
            >
              <span className="chip-index">{index + 1}</span>
              {keyword}
              <button
                type="button"
                className="chip-delete"
                aria-label={`Delete keyword ${keyword}`}
                title={`Delete "${keyword}"`}
                onClick={() => deleteKeyword(index)}
              >
                ×
              </button>
            </span>
          ))}
        </div>

        {/* Warnings */}
        {!firstOk && (
          <p style={{ color: "#b45309", fontWeight: 600, fontSize: "13px", margin: "8px 0 0" }}>
            ⚠ Prothom 4 ta keyword format onujayi nai. Thaka uchit:{" "}
            {expectedFirst}
          </p>
        )}
        {message && (
          <p style={{ color: "#dc2626", fontWeight: 600, fontSize: "13px", margin: "8px 0 0" }}>
            {message}
          </p>
        )}

        {/* Add keyword */}
        <div style={{ display: "flex", gap: "10px", marginTop: "18px" }}>
          <input
            ref={inputRef}
            value={newKeyword}
            onChange={(e) => setNewKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder="New keyword likhe Enter dao (comma diye ekbare koyekta o hobe)"
            spellCheck={false}
            style={{
              flex: 1,
              height: "44px",
              padding: "0 14px",
              border: "1px solid #d1d5db",
              borderRadius: "10px",
              fontSize: "14px",
              boxSizing: "border-box",
            }}
          />
          <Button color="blue" variant="solid" size="md" animated={false} onClick={handleAdd}>
            + Add
          </Button>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: "12px",
            marginTop: "24px",
            flexWrap: "wrap",
          }}
        >
          <Button color="red" variant="outline" size="md" animated={false} onClick={onClose}>
            Cancel
          </Button>
          <Button color="blue" variant="outline" size="md" animated={false} onClick={handleApply}>
            Apply to Review
          </Button>
          <Button
            color="green"
            variant="solid"
            size="md"
            loadingText="Saving..."
            successText="Saved ✓"
            disabled={isSaving || list.length === 0}
            onClick={handleApplyAndSave}
          >
            💾 Apply &amp; Save to Files
          </Button>
        </div>
      </div>
    </div>
  );
}
