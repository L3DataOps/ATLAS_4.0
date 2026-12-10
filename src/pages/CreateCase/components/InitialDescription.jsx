import { useEffect, useMemo, useRef, useState } from "react";
import "./InitialDescription.css";
import "./TagSuggestions.css";
import { inferTags, suggestTags } from "./autoTagMatcher";

const MAX_TAGS = 5;
const AUTO_TAG_DEBOUNCE_MS = 300;

const getTagName = (tag) => {
  if (typeof tag === "string") return tag.trim();
  return tag?.name?.trim() || "";
};

const InitialDescription = ({
  description,
  setDescription,
  tags = [],
  selectedTags = [],
  setSelectedTags,
}) => {
  const [caret, setCaret] = useState(0);
  const [debouncedDescription, setDebouncedDescription] = useState(description);
  const [stickySuggestions, setStickySuggestions] = useState([]);
  const [dismissedTags, setDismissedTags] = useState([]);

  // Track automatically added tags by name.
  const autoAddedTags = useRef(new Set());

  // Normalize the tag names for the matcher.
  const normalizedTags = useMemo(() => {
    return [...new Set(tags.map(getTagName).filter(Boolean))];
  }, [tags]);

  // Find the original tag object using its name.
  const getOriginalTag = (name) => {
    const originalTag = tags.find(
      (tag) => getTagName(tag).toLowerCase() === name.toLowerCase(),
    );

    if (!originalTag) return null;

    // Preserve the complete object, including priority.
    // Legacy string tags have no priority in the source data.
    return typeof originalTag === "string"
      ? { name: originalTag }
      : originalTag;
  };

  // Debounce description typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedDescription(description);
    }, AUTO_TAG_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [description]);

  // Automatically detect tags.
  const autoTags = useMemo(() => {
    const inferredNames = inferTags(debouncedDescription, normalizedTags);

    return [
      ...new Map(
        inferredNames
          .map(getTagName)
          .filter(Boolean)
          .map((name) => [name.toLowerCase(), name]),
      ).values(),
    ];
  }, [debouncedDescription, normalizedTags]);

  // Add and remove automatically detected tags.
  useEffect(() => {
    if (!setSelectedTags) return;

    setSelectedTags((previousTags) => {
      const inferredNames = autoTags.map((tag) => tag.toLowerCase());

      // Keep manually selected tags and currently matching automatic tags.
      const retainedTags = previousTags.filter((tag) => {
        const name = getTagName(tag);

        if (!autoAddedTags.current.has(name)) return true;

        return inferredNames.includes(name.toLowerCase());
      });

      const nextAutoAdded = new Set(
        [...autoAddedTags.current].filter(
          (name) =>
            retainedTags.some(
              (tag) => getTagName(tag).toLowerCase() === name.toLowerCase(),
            ) && inferredNames.includes(name.toLowerCase()),
        ),
      );

      const updatedTags = [...retainedTags];

      autoTags.forEach((name) => {
        const alreadySelected = updatedTags.some(
          (tag) => getTagName(tag).toLowerCase() === name.toLowerCase(),
        );

        const dismissed = dismissedTags.some(
          (tag) => tag.toLowerCase() === name.toLowerCase(),
        );

        if (!alreadySelected && !dismissed && updatedTags.length < MAX_TAGS) {
          const originalTag = getOriginalTag(name);

          if (originalTag) {
            updatedTags.push(originalTag);
            nextAutoAdded.add(name);
          }
        }
      });

      autoAddedTags.current = nextAutoAdded;

      return updatedTags;
    });
  }, [autoTags, dismissedTags, setSelectedTags]);

  // Suggestions based on text before the cursor.
  const liveSuggestions = useMemo(() => {
    if (!description.trim()) return [];

    const suggestions = suggestTags(
      description.slice(0, caret),
      normalizedTags,
      selectedTags.map(getTagName),
    );

    return [
      ...new Map(
        suggestions
          .map(getTagName)
          .filter(Boolean)
          .map((name) => [name.toLowerCase(), name]),
      ).values(),
    ];
  }, [description, caret, normalizedTags, selectedTags]);

  // Keep suggestions visible while typing.
  useEffect(() => {
    if (!liveSuggestions.length) return;

    setStickySuggestions((previous) => {
      const additions = liveSuggestions.filter(
        (name) =>
          !previous.some(
            (existing) => existing.toLowerCase() === name.toLowerCase(),
          ),
      );

      return additions.length ? [...previous, ...additions] : previous;
    });
  }, [liveSuggestions]);

  // Reset suggestions when description is cleared.
  useEffect(() => {
    if (!description.trim()) {
      setStickySuggestions([]);
      setDismissedTags([]);
      setCaret(0);
      setDebouncedDescription("");
      autoAddedTags.current.clear();
    }
  }, [description]);

  // Display only unselected suggestions.
  const suggestedTags = useMemo(() => {
    if (selectedTags.length >= MAX_TAGS) return [];

    return stickySuggestions.filter((name) => {
      const alreadySelected = selectedTags.some(
        (tag) => getTagName(tag).toLowerCase() === name.toLowerCase(),
      );

      const dismissed = dismissedTags.some(
        (tag) => tag.toLowerCase() === name.toLowerCase(),
      );

      return !alreadySelected && !dismissed;
    });
  }, [stickySuggestions, selectedTags, dismissedTags]);

  const updateCaret = (e) => {
    setCaret(e.target.selectionStart ?? 0);
  };

  const handleDescriptionChange = (e) => {
    setDescription(e.target.value);
    setCaret(e.target.selectionStart ?? 0);
  };

  // Add the complete original tag object.
  const addSuggestedTag = (name) => {
    if (!setSelectedTags || selectedTags.length >= MAX_TAGS) return;

    const originalTag = getOriginalTag(name);

    if (!originalTag) return;

    setSelectedTags((previous) => {
      const alreadySelected = previous.some(
        (tag) => getTagName(tag).toLowerCase() === name.toLowerCase(),
      );

      if (alreadySelected || previous.length >= MAX_TAGS) {
        return previous;
      }

      return [...previous, originalTag];
    });

    // This tag was manually accepted, not automatically added.
    autoAddedTags.current.delete(name);

    setDismissedTags((previous) =>
      previous.filter((tag) => tag.toLowerCase() !== name.toLowerCase()),
    );
  };

  return (
    <div className="description">
      <h4>Initial Description</h4>

      <textarea
        className="initial-desc"
        value={description}
        onChange={handleDescriptionChange}
        onClick={updateCaret}
        onKeyUp={updateCaret}
        onSelect={updateCaret}
        placeholder="Enter the initial description..."
      />

      {suggestedTags.length > 0 && (
        <div className="tag-suggestions">
          <span className="tag-suggestions-label">Suggested Tags:</span>

          <div className="tag-suggestions-list">
            {suggestedTags.map((name) => (
              <button
                key={name}
                type="button"
                className="tag-bubble tag-bubble-suggested"
                onMouseDown={(e) => {
                  e.preventDefault();
                  addSuggestedTag(name);
                }}
              >
                + {name}
              </button>
            ))}
          </div>
        </div>
      )}

      {selectedTags.length >= MAX_TAGS && (
        <small className="tag-limit-message">
          Maximum of {MAX_TAGS} tags selected.
        </small>
      )}

      {/* Selected Tags */}
      {/* Selected Tags */}
      {selectedTags.length > 0 && (
        <div className="selected-tags-section">
          <span className="selected-tags-label">Selected Tags:</span>

          <div className="selected-tags-list">
            {selectedTags.map((tag, index) => (
              <span
                key={`${getTagName(tag)}-${index}`}
                className="selected-tag-bubble"
              >
                {getTagName(tag)}

                <button
                  type="button"
                  className="remove-selected-tag"
                  onClick={() => {
                    const tagName = getTagName(tag).toLowerCase();

                    setSelectedTags((previous) =>
                      previous.filter(
                        (selectedTag) =>
                          getTagName(selectedTag).toLowerCase() !== tagName,
                      ),
                    );

                    autoAddedTags.current.delete(tagName);
                  }}
                  title={`Remove ${getTagName(tag)}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default InitialDescription;
