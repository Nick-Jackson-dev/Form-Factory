import { useState } from "react";
import TableHeaderSortable from "./TableHeaderSortable";
import ParagraphConfigurationModal from "./ParagraphConfigurationModal";

export default function ParagraphList({ paragraphList, onParagraphUpdated }) {
  const tableHeaders = [
    { title: "ID", hide: false },
    { title: "Title", hide: false },
    { title: "Text", hide: false },
    { title: "Tags", hide: false },
    { title: "Configured", hide: false },
  ];

  const [selectedParagraphId, setSelectedParagraphId] = useState(null);
  const [showConfigurationModal, setShowConfigurationModal] = useState(false);
  const selectedParagraph = paragraphList.find(
    (paragraph) => paragraph.id === selectedParagraphId,
  );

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
                {(paragraph.isConfigured ??
                  (Array.isArray(paragraph.inputFields) &&
                    paragraph.inputFields.length > 0))
                  ? "Configured"
                  : "Not configured"}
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
