import { useState, useEffect, useMemo } from "react";
import { useAuth } from "../../../context/AuthContext";
import AssignTechModal from "./AssignTechModal";
import TagSelectModal from "./TagSelectModal";
import "./ActivityNotes.css";
import "./TagSuggestions.css";
import { inferTags, suggestTags } from "./autoTagMatcher";

const API_URL = import.meta.env.VITE_API;

const MAX_TAGS = 5;
const AUTO_TAG_DEBOUNCE_MS = 300;

const ActivityNoteNew = ({ onSave, onCancel, caseItem }) => {
  const { user, token } = useAuth();

  const [note, setNote] = useState("");
  const [caret, setCaret] = useState(0);
  const [debouncedNote, setDebouncedNote] = useState("");

  const [status, setStatus] = useState(caseItem?.status || "Dispatched");
  const [activityNoteStatus, setActivityNoteStatus] = useState("");

  const [tags, setTags] = useState([]);

  // Manually selected tags
  const [manualTags, setManualTags] = useState([]);

  // Automatically suggested tags that the user dismissed
  const [dismissedTags, setDismissedTags] = useState([]);

  // Suggestions remain visible while typing
  const [stickySuggestions, setStickySuggestions] = useState([]);

  // Tech assignments
  const [pendingNewTechs, setPendingNewTechs] = useState([]);

  const [showTags, setShowTags] = useState(false);
  const [showAssignTech, setShowAssignTech] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const actionTakenStatuses = [
    "Dispatched",
    "Tech Enroute",
    "In Progress",
    "Follow Up Required",
    "Awaiting Part",
    "Awaiting Drive Time",
    "Not Done",
    "Quote Requested",
    "Quote Awaiting Approval",
    "Quote Approved",
    "Morning Dispatch",
    "Resolved",
  ];

  const activityNoteStatuses = ["Customer Facing", "Internal", "Resolved"];

  // ====================================
  // Load SOF Tags
  // ====================================

  useEffect(() => {
    setTags([]);
    setManualTags([]);
    setDismissedTags([]);
    setStickySuggestions([]);

    if (!caseItem?.equipment?.type) return;

    const fetchTags = async () => {
      try {
        const res = await fetch(`${API_URL}/tags`);

        if (!res.ok) {
          throw new Error("Failed to fetch tags");
        }

        const data = await res.json();

        const match = data.find(
          (t) =>
            t.type?.toLowerCase() === caseItem.equipment.type.toLowerCase(),
        );

        setTags(match?.tags || []);
      } catch (err) {
        console.error("SOF ACTIVITY NOTE TAG ERROR:", err);
        setTags([]);
      }
    };

    fetchTags();
  }, [caseItem?.equipment?.type]);

  // ====================================
  // Debounce Note Text
  // ====================================

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedNote(note);
    }, AUTO_TAG_DEBOUNCE_MS);

    return () => clearTimeout(id);
  }, [note]);

  // ====================================
  // Automatically Infer Tags
  // ====================================

  const autoTags = useMemo(
    () => inferTags(debouncedNote, tags),
    [debouncedNote, tags],
  );

  // Manual tags take priority.
  // Automatically detected tags fill remaining slots.
  const selectedTags = useMemo(() => {
    const auto = autoTags.filter(
      (t) => !manualTags.includes(t) && !dismissedTags.includes(t),
    );

    return [...manualTags, ...auto].slice(0, MAX_TAGS);
  }, [manualTags, autoTags, dismissedTags]);

  // ====================================
  // Tag Selection
  // ====================================

  const toggleTag = (tagName) => {
    if (selectedTags.includes(tagName)) {
      setManualTags((prev) => prev.filter((t) => t !== tagName));

      // Prevent dismissed automatic tags from reappearing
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
  // Live Suggested Tags
  // ====================================

  const liveSuggestions = useMemo(
    () => suggestTags(note.slice(0, caret), tags, selectedTags),
    [note, caret, tags, selectedTags],
  );

  // Keep suggestions visible as the user continues typing
  useEffect(() => {
    if (liveSuggestions.length === 0) return;

    setStickySuggestions((prev) => {
      const added = liveSuggestions.filter((t) => !prev.includes(t));

      return added.length ? [...prev, ...added] : prev;
    });
  }, [liveSuggestions]);

  // Clear suggestions when note is emptied
  useEffect(() => {
    if (!note.trim()) {
      setStickySuggestions([]);
    }
  }, [note]);

  // Hide suggestions once they are selected
  const suggestedTags = useMemo(() => {
    if (selectedTags.length >= MAX_TAGS) return [];

    return stickySuggestions.filter((t) => !selectedTags.includes(t));
  }, [stickySuggestions, selectedTags]);

  const updateCaret = (e) => {
    setCaret(e.target.selectionStart ?? 0);
  };

  // Add/remove a suggested tag without losing textarea focus
  const handleSuggestionMouseDown = (e, tagName) => {
    e.preventDefault();
    toggleTag(tagName);
  };

  // ====================================
  // Reset Tag State
  // ====================================

  const resetTagState = () => {
    setManualTags([]);
    setDismissedTags([]);
    setDebouncedNote("");
    setCaret(0);
    setStickySuggestions([]);
  };

  // ====================================
  // Cancel
  // ====================================

  const handleCancel = () => {
    setPendingNewTechs([]);
    onCancel();
  };

  // ====================================
  // Save Note (+ newly added techs)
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
      const response = await fetch(`${API_URL}/cases/${caseItem._id}/notes`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newNote),
      });

      if (!response.ok) {
        throw new Error("Failed to save note");
      }

      let updatedCase = await response.json();

      // Save newly assigned techs without overwriting existing ones
      if (pendingNewTechs.length > 0) {
        const combinedTechs = [
          ...(updatedCase.techsAssigned || []),
          ...pendingNewTechs,
        ];

        const techResponse = await fetch(`${API_URL}/cases/${caseItem._id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            techsAssigned: combinedTechs,
          }),
        });

        if (!techResponse.ok) {
          throw new Error("Failed to save assigned techs");
        }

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

  // ====================================
  // Counts
  // ====================================

  const totalAssignedCount =
    (caseItem?.techsAssigned?.length || 0) + pendingNewTechs.length;

  const autoSelectedCount = selectedTags.filter(
    (t) => !manualTags.includes(t),
  ).length;

  // ====================================
  // Render
  // ====================================

  return (
    <div className="activity-note-new">
      <div className="activity-note-new-header">
        <h3>{user.name}</h3>

        <div className="activity-note-new-controls">
          {/* Action Taken */}
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {actionTakenStatuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {/* Tags */}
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

          {/* Activity Note Status */}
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

          {/* Assign Techs */}
          <button
            className="assign-tech-button"
            onClick={() => setShowAssignTech(true)}
          >
            Techs{totalAssignedCount ? ` (${totalAssignedCount})` : ""}
            {pendingNewTechs.length > 0 ? " •" : ""}
          </button>
        </div>
      </div>

      {/* Activity Note */}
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

      {/* Suggested Tags */}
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

      {/* Selected Tags */}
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

      {/* Pending Tech Assignments */}
      {pendingNewTechs.length > 0 && (
        <p className="assign-tech-pending-hint">
          {pendingNewTechs.length} new tech
          {pendingNewTechs.length !== 1 ? "s" : ""} will be assigned when this
          note is saved.
        </p>
      )}

      {/* Actions */}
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

      {/* Tag Modal */}
      {showTags && (
        <TagSelectModal
          tags={tags}
          selectedTags={selectedTags}
          onToggleTag={toggleTag}
          onClose={() => setShowTags(false)}
        />
      )}

      {/* Assign Tech Modal */}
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

export default ActivityNoteNew;
