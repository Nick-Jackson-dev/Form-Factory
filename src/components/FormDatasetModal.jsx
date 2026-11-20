import { useEffect, useState } from "react";
import "./ParagraphConfigurationModal.css";

const CATEGORIES = ["Corporate", "Subsidiary", "Regional", "Local Office"];

function isConfigured(paragraph) {
  // Treats explicit configuration or non-empty input fields as configured.
  return (
    paragraph.isConfigured ??
    (Array.isArray(paragraph.inputFields) && paragraph.inputFields.length > 0)
  );
}

export default function FormDatasetModal({
  paragraphs,
  dataset,
  onClose,
  onSaved,
}) {
  // Initializes editing state from a dataset and tracks save status.
  const [name, setName] = useState(() => dataset?.name ?? "");
  const [category, setCategory] = useState(
    () =>
      (CATEGORIES.includes(dataset?.category) && dataset.category) || "",
  );
  const [selectedParagraphs, setSelectedParagraphs] = useState(() =>
    (dataset?.paragraphs ?? [])
      .map((paragraph, originalIndex) => ({ paragraph, originalIndex }))
      .sort(
        (left, right) =>
          (left.paragraph.order ?? left.originalIndex) -
          (right.paragraph.order ?? right.originalIndex),
      )
      .map(({ paragraph }) => ({
        paragraph,
        groupName: paragraph.groupName ?? "General",
      })),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const configuredParagraphs = paragraphs.filter(isConfigured);
  const configuredIds = new Set(
    configuredParagraphs.map((paragraph) => paragraph.id),
  );
  const availableParagraphs = [
    ...configuredParagraphs,
    ...selectedParagraphs
      .filter(({ paragraph }) => !configuredIds.has(paragraph.id))
      .map(({ paragraph }) => paragraph),
  ];

  useEffect(() => {
    // Closes the modal with Escape; saving must finish before closing is allowed.
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSaving) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isSaving, onClose]);

  const toggleParagraph = (paragraph, isSelected) => {
    // Adds or removes a paragraph while defaulting new entries to the General group.
    setSelectedParagraphs((current) =>
      isSelected
        ? [...current, { paragraph, groupName: "General" }]
        : current.filter((entry) => entry.paragraph.id !== paragraph.id),
    );
  };

  const updateGroupName = (paragraphId, groupName) => {
    // Updates only the matching selected paragraph's group name.
    setSelectedParagraphs((current) =>
      current.map((entry) =>
        entry.paragraph.id === paragraphId ? { ...entry, groupName } : entry,
      ),
    );
  };

  const moveParagraph = (index, direction) => {
    // Reorders a selected paragraph, bounded by the start and end of the list.
    setSelectedParagraphs((current) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= current.length) {
        return current;
      }

      const reordered = [...current];
      [reordered[index], reordered[targetIndex]] = [
        reordered[targetIndex],
        reordered[index],
      ];
      return reordered;
    });
  };

  const handleSubmit = async (event) => {
    // Creates or overwrites a dataset after trimming names and assigning paragraph order.
    event.preventDefault();
    setError("");
    setIsSaving(true);

    try {
      const response = await fetch("/api/datasets", {
        method: dataset ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(dataset && { id: dataset.id }),
          name: name.trim(),
          category,
          paragraphs: selectedParagraphs.map(({ paragraph, groupName }, order) => ({
            ...paragraph,
            groupName: groupName.trim(),
            order,
          })),
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to create form dataset.");
      }

      onSaved(result);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to create form dataset.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="paragraph-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <section
        className="paragraph-modal form-dataset-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-dataset-modal-title"
      >
        <header className="paragraph-modal-header">
          <div>
            <h2 id="form-dataset-modal-title">
              {dataset ? "Edit form dataset" : "Create a form dataset"}
            </h2>
            <p>
              Select configured paragraphs, assign groups, and set their order.
              Saving overwrites this dataset.
            </p>
          </div>
          <button
            type="button"
            className="paragraph-modal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={isSaving}
          >
            ×
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <label className="form-dataset-name">
            Dataset name
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={120}
            />
          </label>

          <label className="form-dataset-category">
            Category
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              required
            >
              <option value="" disabled>
                Select a category
              </option>
              {CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="form-dataset-choices">
            <legend>Configured paragraphs</legend>
            {configuredParagraphs.length === 0 ? (
              <p>
                No configured paragraphs are available. Configure a paragraph
                first, then return here.
              </p>
            ) : (
              availableParagraphs.map((paragraph) => (
                <label key={paragraph.id}>
                  <input
                    type="checkbox"
                    checked={selectedParagraphs.some(
                      (entry) => entry.paragraph.id === paragraph.id,
                    )}
                    onChange={(event) =>
                      toggleParagraph(paragraph, event.target.checked)
                    }
                  />
                  <span>
                    {paragraph.title}
                    {!configuredIds.has(paragraph.id) &&
                      " (saved in this dataset)"}
                  </span>
                </label>
              ))
            )}
          </fieldset>

          {selectedParagraphs.length > 0 && (
            <fieldset className="form-dataset-order">
              <legend>Form order and groups</legend>
              <ol>
                {selectedParagraphs.map(({ paragraph, groupName }, index) => (
                  <li key={paragraph.id}>
                    <span className="form-dataset-position">
                      {index + 1}. {paragraph.title}
                    </span>
                    <label>
                      Group name
                      <input
                        type="text"
                        value={groupName}
                        maxLength={120}
                        onChange={(event) =>
                          updateGroupName(paragraph.id, event.target.value)
                        }
                      />
                    </label>
                    <div className="form-dataset-reorder">
                      <button
                        type="button"
                        aria-label={`Move ${paragraph.title} up`}
                        disabled={index === 0}
                        onClick={() => moveParagraph(index, -1)}
                      >
                        Move up
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${paragraph.title} down`}
                        disabled={index === selectedParagraphs.length - 1}
                        onClick={() => moveParagraph(index, 1)}
                      >
                        Move down
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            </fieldset>
          )}

          {error && (
            <p className="paragraph-modal-error" role="alert">
              {error}
            </p>
          )}
          <footer className="paragraph-modal-actions">
            <button type="button" onClick={onClose} disabled={isSaving}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || selectedParagraphs.length === 0}
            >
              {isSaving
                ? dataset
                  ? "Saving..."
                  : "Creating..."
                : dataset
                  ? "Save changes"
                  : "Create dataset"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
