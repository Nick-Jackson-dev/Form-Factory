import { useEffect, useState } from "react";
import { CreateParagraphForm } from "./components/CreateParagraphForm";
import FormDatasetModal from "./components/FormDatasetModal";

import "./App.css";
import ParagraphList from "./components/ParagraphList";

function App() {
  const [createParagraph, setCreateParagraph] = useState(false);
  const [paragraphs, setParagraphs] = useState([]);
  const [paragraphsLoading, setParagraphsLoading] = useState(true);
  const [paragraphsError, setParagraphsError] = useState("");
  const [datasets, setDatasets] = useState([]);
  const [datasetsLoading, setDatasetsLoading] = useState(true);
  const [datasetsError, setDatasetsError] = useState("");
  const [showDatasetModal, setShowDatasetModal] = useState(false);
  const [editingDataset, setEditingDataset] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    const loadParagraphs = async () => {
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
    const controller = new AbortController();

    const loadDatasets = async () => {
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

  return (
    <>
      <h1>Form Factory</h1>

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
            />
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
        {datasetsLoading ? (
          <p>Loading form datasets...</p>
        ) : datasets.length === 0 ? (
          <p>No form datasets have been created yet.</p>
        ) : (
          <div className="form-dataset-list">
            {datasets.map((dataset) => (
              <article className="form-dataset-card" key={dataset.id}>
                <h3>{dataset.name}</h3>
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
                  type="button"
                  onClick={() => {
                    setEditingDataset(dataset);
                    setShowDatasetModal(true);
                  }}
                >
                  Edit / overwrite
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
    </>
  );
}

export default App;
