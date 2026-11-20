import { useEffect, useRef, useState } from "react";
import "./FormDemonstration.css";

function getOrderedParagraphs(dataset) {
  // Sorts copied paragraph entries by their saved order, with original position as fallback.
  return (dataset?.paragraphs ?? [])
    .map((paragraph, originalIndex) => ({ paragraph, originalIndex }))
    .sort(
      (left, right) =>
        (left.paragraph.order ?? left.originalIndex) -
        (right.paragraph.order ?? right.originalIndex),
    )
    .map(({ paragraph }) => paragraph);
}

function getQuestionFields(paragraph) {
  // Deduplicates question fields by text or placeholder coordinates.
  const fields = new Map();
  for (const field of paragraph.inputFields ?? []) {
    const key =
      typeof field.text === "string"
        ? field.text
        : `${field.start}:${field.end}`;
    if (!fields.has(key)) {
      fields.set(key, field);
    }
  }
  return Array.from(fields.values());
}

function getAnswerKey(paragraph, field) {
  // Builds a unique answer key from the paragraph and field identity.
  const fieldKey =
    typeof field.text === "string"
      ? field.text
      : `${field.start}:${field.end}`;
  return `${paragraph.id}:${fieldKey}`;
}

function getParagraphGroups(paragraphs) {
  // Groups adjacent paragraphs by normalized group name.
  return paragraphs.reduce((groups, paragraph) => {
    const name = paragraph.groupName?.trim() || "Ungrouped";
    const lastGroup = groups[groups.length - 1];
    if (lastGroup?.name === name) {
      lastGroup.paragraphs.push(paragraph);
    } else {
      groups.push({ name, paragraphs: [paragraph] });
    }
    return groups;
  }, []);
}

function generateParagraph(paragraph, answers) {
  // Validates placeholders, then replaces them from right to left with submitted answers.
  const source = paragraph.paragraph;
  const fields = [...(paragraph.inputFields ?? [])].sort(
    (left, right) => right.start - left.start,
  );

  return fields.reduce((text, field) => {
    const { start, end } = field;
    const placeholder = `{{${field.text}}}`;
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end > source.length ||
      end <= start ||
      source.slice(start, end) !== placeholder
    ) {
      throw new Error(
        `The configured placeholder positions for "${paragraph.title}" are invalid.`,
      );
    }

    const answer = answers[getAnswerKey(paragraph, field)] ?? "";
    return text.slice(0, start) + answer + text.slice(end);
  }, source);
}

function renderAnswerField(paragraph, field, fieldIndex, answers, setAnswers) {
  // Renders the appropriate controlled input and updates the answer by its unique key.
  const answerKey = getAnswerKey(paragraph, field);
  const value = answers[answerKey] ?? "";
  const formData = field.formData ?? {};
  const question = field.question || formData.label || field.text || "Answer";
  const label = formData.label || question;
  const required = formData.required ?? true;
  const type = formData.type ?? "text";
  const tooltip =
    typeof formData.tooltip === "string"
      ? formData.tooltip
      : typeof field.tooltip === "string"
        ? field.tooltip
        : "";
  const id = `form-answer-${fieldIndex}`;
  const updateAnswer = (nextValue) =>
    setAnswers((current) => ({ ...current, [answerKey]: nextValue }));

  if (type === "radio") {
    const options = Array.isArray(formData.options)
      ? formData.options.filter((option) => typeof option === "string")
      : [];
    return (
      <fieldset className="demonstration-radio" key={answerKey}>
        <legend>{label}</legend>
        <p>{question}</p>
        {tooltip.trim() && (
          <p className="demonstration-tooltip">{tooltip.trim()}</p>
        )}
        {options.length === 0 ? (
          <p role="alert">This radio question has no configured options.</p>
        ) : (
          options.map((option, optionIndex) => (
            <label key={`${option}-${optionIndex}`}>
              <input
                type="radio"
                name={id}
                value={option}
                checked={value === option}
                required={required}
                onChange={() => updateAnswer(option)}
              />
              {option}
            </label>
          ))
        )}
      </fieldset>
    );
  }

  return (
    <div className="demonstration-answer" key={answerKey}>
      {/* <p>{question}</p> */}
      <label htmlFor={id}>{question}</label>
      {tooltip.trim() && (
        <p className="demonstration-tooltip">{tooltip.trim()}</p>
      )}
      {type === "textarea" ? (
        <textarea
          id={id}
          value={value}
          required={required}
          onChange={(event) => updateAnswer(event.target.value)}
        />
      ) : (
        <input
          id={id}
          type={type === "date" || type === "number" ? type : "text"}
          value={value}
          required={required}
          onChange={(event) => updateAnswer(event.target.value)}
        />
      )}
    </div>
  );
}

export default function FormDemonstration({ dataset }) {
  // Stores answers, generated text, and generation errors for the selected dataset.
  const sectionRef = useRef(null);
  const [answers, setAnswers] = useState({});
  const [generatedParagraphs, setGeneratedParagraphs] = useState(null);
  const [error, setError] = useState("");
  const orderedParagraphs = getOrderedParagraphs(dataset);
  const groups = getParagraphGroups(orderedParagraphs);
  const paragraphIndexes = new Map(
    orderedParagraphs.map((paragraph, index) => [paragraph.id, index]),
  );

  useEffect(() => {
    // Scrolls to the demonstration when a dataset is selected.
    if (dataset) {
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [dataset]);

  const handleSubmit = (event) => {
    // Generates output only when every placeholder can be validated and replaced.
    event.preventDefault();
    setError("");

    try {
      setGeneratedParagraphs(
        orderedParagraphs.map((paragraph) => ({
          ...paragraph,
          generatedText: generateParagraph(paragraph, answers),
        })),
      );
    } catch (generationError) {
      setError(
        generationError instanceof Error
          ? generationError.message
          : "Unable to generate paragraphs.",
      );
    }
  };

  const resetDemonstration = () => {
    // Clears answers, output, and errors to restart the current form.
    setAnswers({});
    setGeneratedParagraphs(null);
    setError("");
  };

  return (
    <>
      <section id="step-4" ref={sectionRef} className="form-demonstration">
        <h2>Step 4: Fill Out the Form</h2>
        {dataset ? (
          <>
            <h3>{dataset.name}</h3>
            <form onSubmit={handleSubmit}>
              {groups.map((group, groupIndex) => (
                <fieldset
                  className="demonstration-group"
                  key={`${group.name}-${groupIndex}`}
                >
                  <legend>{group.name}</legend>
                  {group.paragraphs.map((paragraph) => (
                    <article
                      className="demonstration-paragraph"
                      key={paragraph.id}
                    >
                      <h4>{paragraph.title}</h4>
                      {getQuestionFields(paragraph).map((field, fieldIndex) =>
                        renderAnswerField(
                          paragraph,
                          field,
                          `${paragraphIndexes.get(paragraph.id)}-${fieldIndex}`,
                          answers,
                          setAnswers,
                        ),
                      )}
                    </article>
                  ))}
                </fieldset>
              ))}
              {error && (
                <p className="paragraph-modal-error" role="alert">
                  {error}
                </p>
              )}
              <div className="demonstration-actions">
                <button type="submit">Generate paragraphs</button>
                <button type="button" onClick={resetDemonstration}>
                  Start over
                </button>
              </div>
            </form>
          </>
        ) : (
          <p>Select Demonstrate on a form dataset above to fill it out.</p>
        )}
      </section>

      {generatedParagraphs && (
        <section id="step-5" className="form-generated-output">
          <h2>Step 5: Generate the Paragraph</h2>
          <p className="generated-paragraph-text">
            {getParagraphGroups(generatedParagraphs)
              .map((group) =>
                group.paragraphs
                  .map((paragraph) => paragraph.generatedText)
                  .join("\n"),
              )
              .join("\n\n")}
          </p>
        </section>
      )}
    </>
  );
}
