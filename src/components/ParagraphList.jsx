import { useState } from "react";
import TableHeaderSortable from "./TableHeaderSortable";
import ParagraphConfigurationModal from "./ParagraphConfigurationModal";

export default function ParagraphList({
  paragraphList,
  onParagraphUpdated,
  onParagraphDeleted,
}) {
  // Determines whether source text changed after the paragraph was configured.
  const needsReconfiguration = (paragraph) =>
    Boolean(
      (paragraph.isConfigured ??
        (Array.isArray(paragraph.inputFields) &&
          paragraph.inputFields.length > 0)) &&
        paragraph.configuredParagraphText &&
        paragraph.paragraph !== paragraph.configuredParagraphText,
    );

  const tableHeaders = [
    { title: "ID", hide: false },
    { title: "Title", hide: false },
    { title: "Text", hide: false },
    { title: "Tags", hide: false },
    { title: "Configured", hide: false },
    { title: "Actions", hide: false },
  ];

  const [selectedParagraphId, setSelectedParagraphId] = useState(null);
  const [showConfigurationModal, setShowConfigurationModal] = useState(false);
  const [deletingParagraphId, setDeletingParagraphId] = useState(null);
  const selectedParagraph = paragraphList.find(
    (paragraph) => paragraph.id === selectedParagraphId,
  );

  // Resolves the selected row before rendering actions or the configuration modal.
  const closeConfigurationModal = () => setShowConfigurationModal(false);

  return (
    <>
      <table className="paragraph-table">
        <TableHeaderSortable thArray={tableHeaders} />
        <tbody>
          {paragraphList.map((paragraph) => (
            <tr
              key={paragraph.id}
              onClick={() => setSelectedParagraphId(paragraph.id)}
              onDoubleClick={() => {
                setSelectedParagraphId(paragraph.id)
                setShowConfigurationModal(true)}
              }
              className={selectedParagraphId === paragraph.id ? "active" : ""}
            >
              <td>{paragraph.id}</td>
              <td>{paragraph.title}</td>
              <td>{paragraph.paragraph}</td>
              <td>
                {Array.isArray(paragraph.tags)
                  ? paragraph.tags.join(", ")
                  : paragraph.tags}
              </td>
              <td>
                {/* Shows the current configuration state, including pending reconfiguration. */}
                {needsReconfiguration(paragraph)
                  ? "Text edited - reconfiguration needed"
                  : (paragraph.isConfigured ??
                        (Array.isArray(paragraph.inputFields) &&
                          paragraph.inputFields.length > 0))
                    ? "Configured"
                    : "Not configured"}
              </td>
              <td>
                <button
                  type="button"
                  disabled={deletingParagraphId === paragraph.id}
                  onClick={async (event) => {
                    event.stopPropagation();
                    setDeletingParagraphId(paragraph.id);
                    try {
                      await onParagraphDeleted(paragraph);
                    } finally {
                      setDeletingParagraphId(null);
                    }
                  }}
                >
                  {deletingParagraphId === paragraph.id
                    ? "Deleting..."
                    : "Delete"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {selectedParagraph && (
        <div className="paragraph-actions">
          <button onClick={() => setShowConfigurationModal(true)}>
            Configure paragraph
          </button>
          <button onClick={() => setSelectedParagraphId(null)}>Deselect</button>
        </div>
      )}

      {showConfigurationModal && selectedParagraph && (
        <ParagraphConfigurationModal
          key={selectedParagraph.id}
          paragraph={selectedParagraph}
          onClose={closeConfigurationModal}
          onSave={async (updatedParagraph) => {
            await onParagraphUpdated(updatedParagraph);
            closeConfigurationModal();
          }}
        />
      )}
    </>
  );
}
