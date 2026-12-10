import { useState, useEffect, useMemo } from "react";
import { useAuth } from "../../../context/AuthContext";
import AssignTechModal from "./AssignTechModal";
import TagSelectModal from "./TagSelectModal";
import "./ActivityNotes.css";
import "./TagSuggestions.css";
import { inferTags, suggestTags } from "./autoTagMatcher";

const API_URL = import.meta.env.VITE_API;
const RNM_CASE_URL = `${API_URL}/rnm/case`;

const MAX_TAGS = 5;
const AUTO_TAG_DEBOUNCE_MS = 300;

const RNMActivityNoteNew = ({ onSave, onCancel, caseItem }) => {
  const { user, token } = useAuth();

  const [note, setNote] = useState("");
  // Cursor position in the textarea, for live tag suggestions
  const [caret, setCaret] = useState(0);
  const [debouncedNote, setDebouncedNote] = useState("");
  const [status, setStatus] = useState(caseItem?.status || "Dispatched");
  const [activityNoteStatus, setActivityNoteStatus] = useState("");

  const [tags, setTags] = useState([]);

  // Tags the user picked by hand in the modal
  const [manualTags, setManualTags] = useState([]);
  // Auto-suggested tags the user removed; never re-add these automatically
  const [dismissedTags, setDismissedTags] = useState([]);
  // Every tag suggested while typing this note. Bubbles stay until the
  // tag is attached, the note is cleared/saved, or the user clears them.
  const [stickySuggestions, setStickySuggestions] = useState([]);

  // Techs added this session that are not yet saved to the case
  const [pendingNewTechs, setPendingNewTechs] = useState([]);

  const [showTags, setShowTags] = useState(false);
  const [showAssignTech, setShowAssignTech] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const actionTakenStatuses = [
    "Dispatched",
    "Tech Enroute",
    "In Progress",
    "Follow Up Required",
    "Morning Dispatch",
    "Resolved",
  ];

  const activityNoteStatuses = ["Customer Facing", "Internal", "Resolved"];

  // ====================================
  // Load RNM tags based on equipment type
  // Same logic as CreateRemote.jsx
  // ====================================
  useEffect(() => {
    setTags([]);
    setManualTags([]);
    setDismissedTags([]);
    setStickySuggestions([]);

    if (!caseItem?.equipment) return;

    const fetchTags = async () => {
      try {
        const type = caseItem.equipment.type ?? "null";

        const res = await fetch(
          `${API_URL}/rnm/tags/${encodeURIComponent(type)}`,
        );

        if (!res.ok) {
          throw new Error("Failed to fetch RNM tags");
        }

        const data = await res.json();
        setTags(data);
      } catch (err) {
        console.error("RNM ACTIVITY NOTE TAG ERROR:", err);
        setTags([]);
      }
    };

    fetchTags();
  }, [caseItem?.equipment?.type]);

  // ====================================
  // Auto-tagging: debounce the note text, then infer tags from it
  // ====================================
  useEffect(() => {
    const id = setTimeout(() => setDebouncedNote(note), AUTO_TAG_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [note]);

  const autoTags = useMemo(
    () => inferTags(debouncedNote, tags),
    [debouncedNote, tags],
  );

  // Manual picks always win; auto matches fill the remaining slots.
  // Auto tags drop off again if the matching text is deleted.
  const selectedTags = useMemo(() => {
    const auto = autoTags.filter(
      (t) => !manualTags.includes(t) && !dismissedTags.includes(t),
    );
    return [...manualTags, ...auto].slice(0, MAX_TAGS);
  }, [manualTags, autoTags, dismissedTags]);

  const toggleTag = (tagName) => {
    if (selectedTags.includes(tagName)) {
      setManualTags((prev) => prev.filter((t) => t !== tagName));
      if (autoTags.includes(tagName)) {
        setDismissedTags((prev) =>
          prev.includes(tagName) ? prev : [...prev, tagName],
        );
      }
      return;
    }

    if (selectedTags.length >= MAX_TAGS) return;

    setManualTags((prev) => [...prev, tagName]);
    setDismissedTags((prev) => prev.filter((t) => t !== tagName));
  };

  // ====================================
  // Live suggestion bubbles: tags matching the word being typed
  // ====================================
  const liveSuggestions = useMemo(
    () => suggestTags(note.slice(0, caret), tags, selectedTags),
    [note, caret, tags, selectedTags],
  );

  // Remember new suggestions so they don't vanish as the user keeps typing
  useEffect(() => {
    if (liveSuggestions.length === 0) return;
    setStickySuggestions((prev) => {
      const added = liveSuggestions.filter((t) => !prev.includes(t));
      return added.length ? [...prev, ...added] : prev;
    });
  }, [liveSuggestions]);

  // Start fresh when the note is emptied
  useEffect(() => {
    if (!note.trim()) setStickySuggestions([]);
  }, [note]);

  // Only hide a suggestion once it's attached to the note
  const suggestedTags = useMemo(() => {
    if (selectedTags.length >= MAX_TAGS) return [];
    return stickySuggestions.filter((t) => !selectedTags.includes(t));
  }, [stickySuggestions, selectedTags]);

  const updateCaret = (e) => setCaret(e.target.selectionStart ?? 0);

  // Add a suggested tag without moving focus out of the textarea
  const handleSuggestionMouseDown = (e, tagName) => {
    e.preventDefault(); // keeps the cursor where it was
    toggleTag(tagName);
  };

  const resetTagState = () => {
    setManualTags([]);
    setDismissedTags([]);
    setDebouncedNote("");
    setCaret(0);
    setStickySuggestions([]);
  };

  const handleCancel = () => {
    setPendingNewTechs([]);
    onCancel();
  };

  // ====================================
  // Save note (+ newly added techs)
  // ====================================
  const handleSave = async () => {
    if (!note.trim() || isSaving) return;

    if (selectedTags.length === 0) {
      alert("Please select at least one tag.");
      return;
    }

    if (!activityNoteStatus) {
      alert("Please select an activity note status.");
      return;
    }

    setIsSaving(true);

    const newNote = {
      text: note.trim(),
      status,
      activityNoteStatus,
      tags: selectedTags,
      createdBy: {
        name: user.name,
        userId: user.id,
      },
    };

    try {
      const response = await fetch(`${RNM_CASE_URL}/${caseItem._id}/notes`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newNote),
      });

      if (!response.ok) throw new Error("Failed to save note");

      let updatedCase = await response.json();

      if (pendingNewTechs.length > 0) {
        const combinedTechs = [
          ...(updatedCase.techsAssigned || []),
          ...pendingNewTechs,
        ];

        const techResponse = await fetch(`${RNM_CASE_URL}/${caseItem._id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ techsAssigned: combinedTechs }),
        });

        if (!techResponse.ok) throw new Error("Failed to save assigned techs");

        updatedCase = await techResponse.json();
      }

      onSave(updatedCase);

      setNote("");
      resetTagState();
      setActivityNoteStatus("");
      setPendingNewTechs([]);
      setShowTags(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const totalAssignedCount =
    (caseItem?.techsAssigned?.length || 0) + pendingNewTechs.length;

  const autoSelectedCount = selectedTags.filter(
    (t) => !manualTags.includes(t),
  ).length;

  return (
    <div className="activity-note-new">
      <div className="activity-note-new-header">
        <h3>{user.name}</h3>

        <div className="activity-note-new-controls">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {actionTakenStatuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            className="assign-tag-button"
            onClick={() => setShowTags(true)}
            title={
              autoSelectedCount
                ? `${autoSelectedCount} tag(s) auto-selected from note text`
                : undefined
            }
          >
            Tags{selectedTags.length ? ` (${selectedTags.length})` : ""}
            {autoSelectedCount > 0 ? " ✦" : ""}
          </button>

          <select
            value={activityNoteStatus}
            onChange={(e) => setActivityNoteStatus(e.target.value)}
          >
            <option value="" disabled>
              Select type...
            </option>
            {activityNoteStatuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            className="assign-tech-button"
            onClick={() => setShowAssignTech(true)}
          >
            Techs{totalAssignedCount ? ` (${totalAssignedCount})` : ""}
            {pendingNewTechs.length > 0 ? " •" : ""}
          </button>
        </div>
      </div>

      <textarea
        className="activity-note-textarea"
        placeholder="Enter activity note..."
        rows={5}
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          updateCaret(e);
        }}
        onSelect={updateCaret}
      />

      {suggestedTags.length > 0 && (
        <div className="tag-suggestions" aria-label="Suggested tags">
          <span className="tag-suggestions-label">Suggested:</span>
          {suggestedTags.map((tagName) => (
            <button
              key={tagName}
              type="button"
              className="tag-bubble tag-bubble-suggested"
              onMouseDown={(e) => handleSuggestionMouseDown(e, tagName)}
              title="Add tag"
            >
              + {tagName}
            </button>
          ))}
          <button
            type="button"
            className="tag-suggestions-clear"
            onMouseDown={(e) => {
              e.preventDefault();
              setStickySuggestions([]);
            }}
            title="Clear suggestions"
          >
            Clear
          </button>
        </div>
      )}

      {selectedTags.length > 0 && (
        <div className="tag-suggestions" aria-label="Selected tags">
          <span className="tag-suggestions-label">
            Tags ({selectedTags.length}/{MAX_TAGS}):
          </span>
          {selectedTags.map((tagName) => (
            <button
              key={tagName}
              type="button"
              className={`tag-bubble tag-bubble-selected${
                manualTags.includes(tagName) ? "" : " tag-bubble-auto"
              }`}
              onMouseDown={(e) => handleSuggestionMouseDown(e, tagName)}
              title={
                manualTags.includes(tagName)
                  ? "Remove tag"
                  : "Auto-selected from note. Click to remove"
              }
            >
              {tagName} ×
            </button>
          ))}
        </div>
      )}

      {pendingNewTechs.length > 0 && (
        <p className="assign-tech-pending-hint">
          {pendingNewTechs.length} new tech
          {pendingNewTechs.length !== 1 ? "s" : ""} will be assigned when this
          note is saved.
        </p>
      )}

      <div className="activity-note-actions">
        <button
          className="save-note-button"
          onClick={handleSave}
          disabled={
            !note.trim() ||
            selectedTags.length === 0 ||
            !activityNoteStatus ||
            isSaving
          }
        >
          {isSaving ? "Saving..." : "Save"}
        </button>

        <button
          className="cancel-note-button"
          onClick={handleCancel}
          disabled={isSaving}
        >
          Cancel
        </button>
      </div>

      {showTags && (
        <TagSelectModal
          tags={tags}
          selectedTags={selectedTags}
          onToggleTag={toggleTag}
          onClose={() => setShowTags(false)}
        />
      )}

      {showAssignTech && (
        <AssignTechModal
          pendingNewTechs={pendingNewTechs}
          onChangePendingNewTechs={setPendingNewTechs}
          onClose={() => setShowAssignTech(false)}
        />
      )}
    </div>
  );
};

export default RNMActivityNoteNew;
