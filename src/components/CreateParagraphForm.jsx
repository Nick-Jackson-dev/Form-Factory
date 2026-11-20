import { useState } from "react";
import { BasicFormBody } from "./basicFormComponents";

const CreateParagraphForm = ({
  createParagraph,
  setCreateParagraph,
  onParagraphCreated,
}) => {
  // Stores the draft paragraph fields and submit status; tags should be text while editing.
  const [paragraph, setParagraph] = useState("");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [date, setDate] = useState("");
  const [tags, setTags] = useState("");
  const [id, setId] = useState("");
  const [submitError, setSubmitError] = useState("");

  const handleSubmit = async (e) => {
    // Validates and submits the form, then clears it after a successful API response.
    e.preventDefault();
    setSubmitError("");

    const newParagraph = {
      paragraph,
      title,
      author,
      date,
      tags,
      id,
      isConfigured: false,
      configuredParagraphText: null,
    };

    try {
      const response = await fetch("/api/paragraphs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newParagraph),
      });

      if (!response.ok) {
        const { error } = await response.json();
        throw new Error(error || "Unable to save paragraph.");
      }

      onParagraphCreated(newParagraph);
      setParagraph("");
      setTitle("");
      setAuthor("");
      setDate("");
      setTags([]);
      setId("");
      setCreateParagraph(false);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Unable to save paragraph.",
      );
    }
  };

  const handleTagsChange = (e) => {
    // Converts comma-separated tag text into trimmed array values.
    const tagsArray = e.target.value.split(",").map((tag) => tag.trim());
    setTags(tagsArray);
  };

  const onCancel = () => {
    // Resets all draft values and closes the create form.
    // Clear the form fields
    setParagraph("");
    setTitle("");
    setAuthor("");
    setDate("");
    setTags([]);
    setId("");
    //close the form
    setCreateParagraph(false);
  };

  return (
    <div>
      {!createParagraph && (
        <button
          className="create-a-paragraph-button"
          onClick={() => setCreateParagraph(true)}
        >
          Create a paragraph
        </button>
      )}
      {createParagraph && (
        <>
          <form onSubmit={handleSubmit}>
            <BasicFormBody
            columns= {2}
              formData={[
                {
                  label: "Title",
                  type: "text",
                  id: "title",
                  value: title,
                  onChange: (e) => setTitle(e.target.value),
                  required: true
                },
                {
                  label: "ID",
                  type: "text",
                  id: "id",
                  value: id,
                  onChange: (e) => setId(e.target.value),
                  required: true
                },
                {
                  label: "Tags",
                  type: "text",
                  id: "tags",
                  value: tags,
                  onChange: (e) => setTags(e.target.value),
                }
              ]}
            >
              <p className="tool-tip">
                Enter tags separated by commas (e.g., tag1, tag2, tag3)
              </p>
              <label htmlFor="paragraph">Paragraph:</label>
              <textarea
                cols= "50"
                rows= "10"
                id="paragraph"
                value={paragraph}
                onChange={(e) => setParagraph(e.target.value)}
              ></textarea>
            </BasicFormBody>

            {submitError && <p role="alert">{submitError}</p>}
            <button type="submit">Create</button>
          </form>
          <button className="button cancel" onClick={onCancel}>
            Cancel
          </button>{" "}
        </>
      )}
    </div>
  );
};

export { CreateParagraphForm };
