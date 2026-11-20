import { useEffect, useState } from "react";
import { CreateParagraphForm } from "./components/CreateParagraphForm";
import FormDemonstration from "./components/FormDemonstration";
import FormDatasetModal from "./components/FormDatasetModal";

import "./App.css";
import ParagraphList from "./components/ParagraphList";

function App() {
  // Tracks the page data and modal state; loaders require successful API responses.
  const [createParagraph, setCreateParagraph] = useState(false);
  const [paragraphs, setParagraphs] = useState([]);
  const [paragraphsLoading, setParagraphsLoading] = useState(true);
  const [paragraphsError, setParagraphsError] = useState("");
  const [paragraphDeleteError, setParagraphDeleteError] = useState("");
  const [datasets, setDatasets] = useState([]);
  const [datasetsLoading, setDatasetsLoading] = useState(true);
  const [datasetsError, setDatasetsError] = useState("");
  const [datasetDeleteError, setDatasetDeleteError] = useState("");
  const [deletingDatasetId, setDeletingDatasetId] = useState(null);
  const [showDatasetModal, setShowDatasetModal] = useState(false);
  const [editingDataset, setEditingDataset] = useState(null);
  const [demonstration, setDemonstration] = useState(null);

  useEffect(() => {
    // Loads paragraphs once and aborts the request if the component unmounts.
    const controller = new AbortController();

    const loadParagraphs = async () => {
      // Fetches paragraph data and reports API or response-format failures.
      try {
        const response = await fetch("/api/paragraphs", {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error("Unable to load paragraphs.");
        }

        const savedParagraphs = await response.json();
        if (!Array.isArray(savedParagraphs)) {
          throw new Error("Paragraph data must be an array.");
        }
        setParagraphs(savedParagraphs);
      } catch (error) {
        if (!controller.signal.aborted) {
          setParagraphsError(
            error instanceof Error ? error.message : "Unable to load paragraphs.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setParagraphsLoading(false);
        }
      }
    };

    loadParagraphs();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    // Loads form datasets once and aborts the request if the component unmounts.
    const controller = new AbortController();

    const loadDatasets = async () => {
      // Fetches dataset data and reports API or response-format failures.
      try {
        const response = await fetch("/api/datasets", {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error("Unable to load form datasets.");
        }

        const savedDatasets = await response.json();
        if (!Array.isArray(savedDatasets)) {
          throw new Error("Dataset data must be an array.");
        }
        setDatasets(savedDatasets);
      } catch (error) {
        if (!controller.signal.aborted) {
          setDatasetsError(
            error instanceof Error ? error.message : "Unable to load form datasets.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setDatasetsLoading(false);
        }
      }
    };

    loadDatasets();
    return () => controller.abort();
  }, []);

  const saveParagraphConfiguration = async (updatedParagraph) => {
    // Persists a configured paragraph and replaces the matching in-memory entry.
    const response = await fetch("/api/paragraphs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updatedParagraph),
    });

    if (!response.ok) {
      const { error } = await response.json();
      throw new Error(error || "Unable to save paragraph configuration.");
    }

    setParagraphs((currentParagraphs) =>
      currentParagraphs.map((paragraph) =>
        paragraph.id === updatedParagraph.id ? updatedParagraph : paragraph,
      ),
    );
  };

  const deleteParagraph = async (paragraph) => {
    // Confirms deletion, then removes the paragraph through the API.
    if (
      !window.confirm(
        `Delete the paragraph "${paragraph.title}"? Form datasets using it will be marked out of date.`,
      )
    ) {
      return;
    }

    setParagraphDeleteError("");
    try {
      const response = await fetch("/api/paragraphs", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: paragraph.id }),
      });

      if (!response.ok) {
        const { error } = await response.json();
        throw new Error(error || "Unable to delete paragraph.");
      }

      setParagraphs((currentParagraphs) =>
        currentParagraphs.filter((item) => item.id !== paragraph.id),
      );
    } catch (error) {
      setParagraphDeleteError(
        error instanceof Error ? error.message : "Unable to delete paragraph.",
      );
    }
  };

  const deleteDataset = async (dataset) => {
    // Confirms deletion and removes the matching dataset and demonstration.
    if (!window.confirm(`Delete the form dataset "${dataset.name}"?`)) {
      return;
    }

    setDatasetDeleteError("");
    setDeletingDatasetId(dataset.id);
    try {
      const response = await fetch("/api/datasets", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: dataset.id }),
      });

      if (!response.ok) {
        const { error } = await response.json();
        throw new Error(error || "Unable to delete form dataset.");
      }

      setDatasets((currentDatasets) =>
        currentDatasets.filter((item) => item.id !== dataset.id),
      );
      setDemonstration((current) =>
        current?.dataset.id === dataset.id ? null : current,
      );
    } catch (error) {
      setDatasetDeleteError(
        error instanceof Error
          ? error.message
          : "Unable to delete form dataset.",
      );
    } finally {
      setDeletingDatasetId(null);
    }
  };

  const paragraphIds = new Set(paragraphs.map((paragraph) => paragraph.id));
  // Creates a quick lookup for detecting datasets that reference deleted paragraphs.

  return (
    <>
      <header id="header">
        <h1>Form Factory</h1>

        <nav id="navbar" aria-label="Main navigation">
          <ul className="nav-items">
            <li className="nav-item"><a href="#step-1">Top</a></li>
            <li className="nav-item"><a href="#step-2">Paragraphs</a></li>
            <li className="nav-item"><a href="#step-3">Forms</a></li>
            <li className="nav-item"><a href="#step-4">Demo</a></li>
          </ul>
        </nav>
      </header>

      <section id="step-1">
        <div className="create-a-paragraph">
          <h2>Step 1: Create a Paragraph</h2>
          <CreateParagraphForm
            createParagraph={createParagraph}
            setCreateParagraph={setCreateParagraph}
            onParagraphCreated={(paragraph) =>
              setParagraphs((currentParagraphs) => [
                ...currentParagraphs,
                paragraph,
              ])
            }
          />
        </div>
      </section>

      <hr></hr>{" "}

      <section id="step-2">
        <div id="paragraphs">
          <h2>Step 2: Configure Paragraphs</h2>
          <p>Here you can see the paragraphs that have been created.</p>
          {paragraphsError && <p role="alert">{paragraphsError}</p>}
          {paragraphsLoading ? (
            <p>Loading paragraphs...</p>
          ) : paragraphs.length === 0 ? (
            <p>No paragraphs have been created yet.</p>
          ) : (
            <ParagraphList
              paragraphList={paragraphs}
              onParagraphUpdated={saveParagraphConfiguration}
              onParagraphDeleted={deleteParagraph}
            />
          )}
          {paragraphDeleteError && (
            <p role="alert">{paragraphDeleteError}</p>
          )}
        </div>
      </section>

       <hr></hr>{" "}

      <section id="step-3">
        <h2>Step 3: Create a Form</h2>
        <p>Combine configured paragraphs into an ordered form dataset.</p>
        <button
          type="button"
          onClick={() => {
            setEditingDataset(null);
            setShowDatasetModal(true);
          }}
        >
          Create a form dataset
        </button>
        {datasetsError && <p role="alert">{datasetsError}</p>}
        {datasetDeleteError && <p role="alert">{datasetDeleteError}</p>}
        {datasetsLoading ? (
          <p>Loading form datasets...</p>
        ) : datasets.length === 0 ? (
          <p>No form datasets have been created yet.</p>
        ) : (
          <div className="form-dataset-list">
            {datasets.map((dataset) => (
              <article className="form-dataset-card" key={dataset.id}>
                <h3>{dataset.name}</h3>
                {dataset.paragraphs.some(
                  (paragraph) => !paragraphIds.has(paragraph.id),
                ) && (
                  <p className="form-dataset-out-of-date" role="status">
                    Out of date: one or more paragraphs in this dataset have
                    been deleted.
                  </p>
                )}
                <p>Category: {dataset.category || "Not set"}</p>
                <ol>
                  {dataset.paragraphs.map((paragraph) => (
                    <li key={`${dataset.id}-${paragraph.id}`}>
                      <strong>{paragraph.title}</strong>
                      {paragraph.groupName && (
                        <span> — Group: {paragraph.groupName}</span>
                      )}
                    </li>
                  ))}
                </ol>
                <button
                  className="action-button"
                  type="button"
                  onClick={() => {
                    setEditingDataset(dataset);
                    setShowDatasetModal(true);
                  }}
                >
                  Edit / overwrite
                </button>
                <button
                className="action-button"
                  type="button"
                  onClick={() => deleteDataset(dataset)}
                  disabled={deletingDatasetId === dataset.id}
                >
                  {deletingDatasetId === dataset.id
                    ? "Deleting..."
                    : "Delete dataset"}
                </button>
                <button
                className="action-button"
                  type="button"
                  onClick={() =>
                    setDemonstration((current) => ({
                      dataset,
                      version: (current?.version ?? 0) + 1,
                    }))
                  }
                >
                  Demonstrate
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {showDatasetModal && (
        <FormDatasetModal
          key={editingDataset?.id ?? "new"}
          paragraphs={paragraphs}
          dataset={editingDataset}
          onClose={() => setShowDatasetModal(false)}
          onSaved={(savedDataset) => {
            setDatasets((currentDatasets) =>
              currentDatasets.some(
                (dataset) => dataset.id === savedDataset.id,
              )
                ? currentDatasets.map((dataset) =>
                    dataset.id === savedDataset.id ? savedDataset : dataset,
                  )
                : [...currentDatasets, savedDataset],
            );
            setEditingDataset(null);
            setShowDatasetModal(false);
          }}
        />
      )}

      <FormDemonstration
        key={demonstration?.version ?? "empty"}
        dataset={demonstration?.dataset ?? null}
      />
    </>
  );
}

export default App;
