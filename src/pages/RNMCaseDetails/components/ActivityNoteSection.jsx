import { useEffect, useState } from "react";
import "./ActivityNotes.css";
import RNMActivityNoteNew from "./RNMActivityNoteNew";
import ActivityNoteCard from "./ActivityNoteCard";
import noteIcon from "../../../images/file (1).png";

const ActivityNoteSection = ({ caseItem, setCaseItem }) => {
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [notes, setNotes] = useState([]);

  const handleSaveNote = (updatedCase) => {
    setCaseItem((prev) => ({
      ...prev,
      ...updatedCase,
      site: updatedCase.site ?? prev.site,
      equipment: updatedCase.equipment ?? prev.equipment,
    }));

    setIsAddingNote(false);
  };

  const handleNoteUpdated = (updatedCase) => {
    setCaseItem((prev) => ({
      ...prev,
      ...updatedCase,
      site: updatedCase.site ?? prev.site,
      equipment: updatedCase.equipment ?? prev.equipment,
    }));
  };

  const handleCancel = () => {
    setIsAddingNote(false);
  };

  useEffect(() => {
    setNotes(caseItem?.caseNotes || []);
  }, [caseItem]);

  const sortedNotes = [...notes].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );

  const hasNotes = sortedNotes.length > 0;

  return (
    <div className="activity-note-section">
      <div className="across">
        <h2>Activity Notes</h2>

        <button
          className="add-note-button"
          onClick={() => setIsAddingNote(true)}
          disabled={isAddingNote}
        >
          Add Note
          <img src={noteIcon} alt="Add Note" className="note-icon" />
        </button>
      </div>

      <div className="border"></div>

      <div
        className={`activity-notes-container ${
          hasNotes ? "has-notes" : "empty"
        }`}
      >
        {!hasNotes && !isAddingNote && (
          <div className="no-notes-watermark">No Notes Added</div>
        )}

        {isAddingNote && (
          <RNMActivityNoteNew
            onSave={handleSaveNote}
            onCancel={handleCancel}
            caseItem={caseItem}
          />
        )}

        {sortedNotes.map((note, index) => (
          <ActivityNoteCard
            key={note._id || note.id || index}
            note={note}
            caseId={caseItem._id}
            caseItem={caseItem}
            onUpdated={handleNoteUpdated}
          />
        ))}
      </div>
    </div>
  );
};

export default ActivityNoteSection;
