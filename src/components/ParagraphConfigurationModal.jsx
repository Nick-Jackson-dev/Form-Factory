import { useEffect, useState } from "react";
import "./ParagraphConfigurationModal.css";

const PLACEHOLDER_PATTERN = /\{\{([\s\S]*?)\}\}/g;
const FIELD_TYPES = ["text", "number", "date", "textarea", "radio"];

function getParagraphFields(paragraph, existingFields = paragraph.inputFields ?? []) {
  // Finds placeholders and merges existing field settings by position or text.
  const groupedFields = new Map();
  let match;

  while ((match = PLACEHOLDER_PATTERN.exec(paragraph.paragraph)) !== null) {
    const start = match.index;
    const end = PLACEHOLDER_PATTERN.lastIndex;
    const text = match[1];
    const existingField =
      existingFields.find(
        (field) => field.start === start && field.end === end,
      ) ??
      existingFields.find((field) => field.text === text);
    const defaultQuestion =
      text.trim() || `Question ${groupedFields.size + 1}`;
    let field = groupedFields.get(text);

    if (!field) {
      const formData = existingField?.formData ?? {};
      const type = formData.type ?? "text";
      const options = Array.isArray(formData.options)
        ? formData.options
        : [];
      field = {
        text,
        question: existingField?.question ?? defaultQuestion,
        formData: {
          type,
          label: formData.label ?? defaultQuestion,
          tooltip: formData.tooltip ?? existingField?.tooltip ?? "",
          required: formData.required ?? true,
          options:
            type === "radio" && options.length === 0
              ? ["Option 1", "Option 2"]
              : options,
        },
        occurrences: [],
      };
      groupedFields.set(text, field);
    }

    field.occurrences.push({ start, end });
  }

  return Array.from(groupedFields.values());
}

export default function ParagraphConfigurationModal({
  paragraph,
  onClose,
  onSave,
}) {
  // Initializes editable text and field settings, and tracks save status.
  const [paragraphText, setParagraphText] = useState(paragraph.paragraph);
  const [fields, setFields] = useState(() => getParagraphFields(paragraph));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const configuredText = paragraph.configuredParagraphText ?? paragraph.paragraph;
  const textNeedsReconfiguration =
    paragraphText !== configuredText;

  useEffect(() => {
    // Handles Escape while a save is not active and removes the listener on cleanup.
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSaving) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isSaving, onClose]);

  const updateField = (fieldIndex, update) => {
    // Updates a top-level field setting at the selected index.
    setFields((currentFields) =>
      currentFields.map((field, index) =>
        index === fieldIndex ? { ...field, ...update } : field,
      ),
    );
  };

  const updateFormData = (fieldIndex, update) => {
    // Updates form metadata for one placeholder field.
    setFields((currentFields) =>
      currentFields.map((field, index) =>
        index === fieldIndex
          ? { ...field, formData: { ...field.formData, ...update } }
          : field,
      ),
    );
  };

  const updateFieldType = (fieldIndex, type) => {
    // Changes field type and initializes radio options when needed.
    setFields((currentFields) =>
      currentFields.map((field, index) => {
        if (index !== fieldIndex) {
          return field;
        }

        const options = field.formData.options;
        return {
          ...field,
          formData: {
            ...field.formData,
            type,
            ...(type === "radio" && options.length === 0
              ? { options: ["Option 1", "Option 2"] }
              : {}),
          },
        };
      }),
    );
  };

  const addRadioOption = (fieldIndex) => {
    // Appends the next available numbered option to a radio field.
    const field = fields[fieldIndex];
    let optionNumber = 1;
    while (field.formData.options.includes(`Option ${optionNumber}`)) {
      optionNumber += 1;
    }

    updateFormData(fieldIndex, {
      options: [...field.formData.options, `Option ${optionNumber}`],
    });
  };

  const handleParagraphTextChange = (event) => {
    // Rebuilds placeholder fields while preserving settings from matching occurrences.
    const nextText = event.target.value;
    const existingFields = fields.flatMap((field) =>
      field.occurrences.map(({ start, end }) => ({
        start,
        end,
        text: field.text,
        question: field.question,
        formData: field.formData,
      })),
    );

    setParagraphText(nextText);
    setFields(
      getParagraphFields(
        { ...paragraph, paragraph: nextText },
        existingFields,
      ),
    );
  };

  const handleSubmit = async (event) => {
    // Flattens grouped placeholders into saved input fields and waits for the parent save.
    event.preventDefault();
    setError("");
    setIsSaving(true);

    try {
      const inputFields = fields.flatMap((field) =>
        field.occurrences.map(({ start, end }) => ({
          start,
          end,
          text: field.text,
          question: field.question,
          formData: field.formData,
        })),
      );
      await onSave({
        ...paragraph,
        paragraph: paragraphText,
        configuredParagraphText: paragraphText,
        isConfigured: true,
        inputFields,
      });
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save paragraph configuration.",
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
        className="paragraph-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="paragraph-modal-title"
      >
        <header className="paragraph-modal-header">
          <div>
            <h2 id="paragraph-modal-title">Configure paragraph</h2>
            <p>{paragraph.title}</p>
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

        <label className="paragraph-text-editor">
          Paragraph text
          <textarea
            value={paragraphText}
            required
            onChange={handleParagraphTextChange}
          />
        </label>
        {textNeedsReconfiguration && (
          <p className="paragraph-text-status" role="status">
            Paragraph text has been edited. Save configuration to reconfigure
            this paragraph.
          </p>
        )}

        <form onSubmit={handleSubmit}>
          {fields.length === 0 ? (
            <p className="paragraph-modal-empty">
              This paragraph has no {"{{...}}"} placeholders. Add text in
              double braces, for example {"{{your question}}"}, to
              create a form field.
            </p>
          ) : (
            <div className="paragraph-field-list">
              {fields.map((field, index) => (
                <fieldset className="paragraph-field-config" key={field.text}>
                  <legend>
                    Field {index + 1}: <code>{"{{"}{field.text}{"}}"}</code>
                  </legend>
                  <p className="paragraph-field-position">
                    Occurrences:{" "}
                    {field.occurrences
                      .map(({ start, end }) => `${start}–${end}`)
                      .join(", ")}{" "}
                    (end index exclusive)
                  </p>
                  <label>
                    Form field label
                    <input
                      type="text"
                      value={field.formData.label}
                      required
                      onChange={(event) =>
                        updateFormData(index, { label: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    Question
                    <input
                      type="text"
                      value={field.question}
                      required
                      onChange={(event) =>
                        updateField(index, { question: event.target.value })
                      }
                    />
                  </label>
                  
                  <label>
                    Tooltip
                    <input
                      type="text"
                      value={field.formData.tooltip}
                      placeholder="Optional help text"
                      onChange={(event) =>
                        updateFormData(index, { tooltip: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    Field type
                    <select
                      value={field.formData.type}
                      onChange={(event) =>
                        updateFieldType(index, event.target.value)
                      }
                    >
                      {FIELD_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type === "textarea"
                            ? "Long answer"
                            : type[0].toUpperCase() + type.slice(1)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {field.formData.type === "radio" && (
                    <fieldset className="paragraph-radio-options">
                      <legend>Radio options</legend>
                      {field.formData.options.map((option, optionIndex) => (
                        <div
                          className="paragraph-radio-option"
                          key={optionIndex}
                        >
                          <input
                            type="text"
                            value={option}
                            aria-label={`Option ${optionIndex + 1}`}
                            required
                            onChange={(event) =>
                              updateFormData(index, {
                                options: field.formData.options.map(
                                  (currentOption, currentIndex) =>
                                    currentIndex === optionIndex
                                      ? event.target.value
                                      : currentOption,
                                ),
                              })
                            }
                          />
                          <button
                            type="button"
                            aria-label={`Remove option ${optionIndex + 1}`}
                            disabled={field.formData.options.length === 1}
                            onClick={() =>
                              updateFormData(index, {
                                options: field.formData.options.filter(
                                  (_, currentIndex) =>
                                    currentIndex !== optionIndex,
                                ),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => addRadioOption(index)}
                      >
                        Add option
                      </button>
                    </fieldset>
                  )}
                  <label className="paragraph-field-required">
                    <input
                      type="checkbox"
                      checked={field.formData.required}
                      onChange={(event) =>
                        updateFormData(index, {
                          required: event.target.checked,
                        })
                      }
                    />
                    Required
                  </label>
                </fieldset>
              ))}
            </div>
          )}

          {error && <p className="paragraph-modal-error" role="alert">{error}</p>}
          <footer className="paragraph-modal-actions">
            <button type="button" onClick={onClose} disabled={isSaving}>
              Cancel
            </button>
            <button type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : "Save configuration"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
