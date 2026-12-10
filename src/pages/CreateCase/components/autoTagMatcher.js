// ============================================================
// Auto-tag inference for RNM activity notes
//
// Infers tags like "Replaced Capacitor" / "Replaced Fan Blower Motor"
// from free text like "John replaced the capacitor and the motor".
//
// How it works:
//   1. Every tag name is split into an ACTION ("Replaced") and SUBJECT
//      words ("Fan", "Blower", "Motor").
//   2. The note is split into sentences. Inside a sentence, an action
//      word applies to every part mentioned after it until the next
//      action word ("replaced the cap and motor, checked the coil").
//   3. A tag matches when the note uses the same action on at least one
//      of the tag's subject words. Tags that match more of their words
//      win over tags that match fewer.
//
// Extend ACTION_GROUPS and ALIASES below with your techs' vocabulary.
// ============================================================

// Action words, written as stems (see stem() below).
// Words in the same group mean the same thing.
const ACTION_GROUPS = {
  replace: ["replac", "swap", "swapp", "chang"],
  install: ["install"],
  repair: ["repair", "fix", "patch", "rewir"],
  clean: ["clean", "flush", "wash"],
  check: ["check", "inspect", "test", "verify", "diagnos", "troubleshoot"],
  reset: ["reset", "reboot", "restart"],
  adjust: ["adjust", "calibrat", "tighten"],
  order: ["order"],
};

// Tech shorthand -> the stem used in tag names
const ALIASES = {
  cap: "capacitor",
  caps: "capacitor",
  comp: "compressor",
  comps: "compressor",
  tstat: "thermostat",
  stat: "thermostat",
  thermo: "thermostat",
  cond: "condenser",
  evap: "evaporator",
  mtr: "motor",
};

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "of", "on", "in", "at", "to", "for",
  "with", "from", "by", "his", "her", "their", "its", "was", "were", "is",
  "are", "be", "been", "has", "had", "have", "then", "also", "both",
  "out", "up", "it", "they", "he", "she", "we", "i",
]);

// Words that cancel the action right after them ("did not replace")
const NEGATIONS = new Set([
  "not", "no", "never", "didn", "didnt", "t", "without", "unabl", "couldn",
]);

const ACTION_LOOKUP = new Map(
  Object.entries(ACTION_GROUPS).flatMap(([group, words]) =>
    words.map((w) => [w, group]),
  ),
);

// Light stemmer so "replaced", "replacing", "replace" all become "replac"
export const stem = (word) => {
  let s = word;
  if (s.length > 4) {
    if (s.endsWith("ing")) s = s.slice(0, -3);
    else if (s.endsWith("ied")) s = s.slice(0, -3) + "y";
    else if (s.endsWith("ed")) s = s.slice(0, -2);
    else if (s.endsWith("es") && !s.endsWith("ses")) s = s.slice(0, -2);
    else if (s.endsWith("s") && !s.endsWith("ss")) s = s.slice(0, -1);
  }
  if (s.length > 3 && s.endsWith("e")) s = s.slice(0, -1);
  return s;
};

const tokenize = (text) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .filter((w) => !STOPWORDS.has(w))
    .map((w) => ALIASES[w] ?? stem(w))
    .map((w) => ALIASES[w] ?? w);

const getTagName = (tag) => (typeof tag === "string" ? tag : tag?.name);

const getTagKeywords = (tag) =>
  typeof tag === "object" && Array.isArray(tag?.keywords) ? tag.keywords : [];

// "Replaced Fan Blower Motor" -> { action: "replace", subjects: [fan, blower, motor] }
const parseTag = (tag) => {
  const tokens = tokenize(getTagName(tag) || "");
  let action = null;
  const subjects = [];
  for (const tok of tokens) {
    const group = ACTION_LOOKUP.get(tok);
    if (group && !action) action = group;
    else if (!group) subjects.push(tok);
  }
  return { action, subjects: [...new Set(subjects)] };
};

// Note -> which subject words were mentioned under which action
const analyzeNote = (text) => {
  const actionSubjects = {}; // action group -> Set of subject stems
  const allTokens = new Set();

  for (const clause of text.split(/[.!?;\n]+/)) {
    const tokens = tokenize(clause);
    let action = null;

    tokens.forEach((tok, i) => {
      allTokens.add(tok);
      const group = ACTION_LOOKUP.get(tok);
      if (group) {
        const negated = tokens
          .slice(Math.max(0, i - 2), i)
          .some((t) => NEGATIONS.has(t));
        action = negated ? null : group;
        return;
      }
      if (action) {
        (actionSubjects[action] ??= new Set()).add(tok);
      }
    });
  }

  return { actionSubjects, allTokens };
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const keywordMatches = (text, phrase) =>
  new RegExp(`(^|\\W)${escapeRegex(phrase)}(?=\\W|$)`, "i").test(text);

// Returns tag names inferred from the note, best matches first
export const inferTags = (text, tags) => {
  if (!text?.trim() || !tags?.length) return [];

  const { actionSubjects, allTokens } = analyzeNote(text);
  const scored = [];

  for (const tag of tags) {
    const name = getTagName(tag);
    if (!name) continue;

    // Explicit keywords from the backend always win
    if (getTagKeywords(tag).some((kw) => keywordMatches(text, kw))) {
      scored.push({ name, score: 2, matched: [`kw:${name}`] });
      continue;
    }

    const { action, subjects } = parseTag(tag);
    if (subjects.length === 0) continue;

    if (action) {
      // Action tag: same action must apply to at least one subject word
      const seen = actionSubjects[action];
      if (!seen) continue;
      const matched = subjects.filter((s) => seen.has(s));
      if (matched.length === 0) continue;
      scored.push({ name, score: matched.length / subjects.length, matched });
    } else {
      // Non-action tag (e.g. "No Cooling"): every word must appear
      if (subjects.every((s) => allTokens.has(s))) {
        scored.push({ name, score: 1, matched: subjects });
      }
    }
  }

  // For each note word, keep only the tag(s) that use it best, so
  // "replaced capacitor" picks "Replaced Capacitor" rather than every
  // tag that happens to contain "capacitor".
  const bestForWord = new Map();
  for (const s of scored) {
    for (const w of s.matched) {
      bestForWord.set(w, Math.max(bestForWord.get(w) ?? 0, s.score));
    }
  }

  return scored
    .filter((s) => s.matched.some((w) => s.score >= bestForWord.get(w)))
    .sort((a, b) => b.score - a.score)
    .map((s) => s.name);
};

// ============================================================
// Live suggestions while typing
//
// Looks at the last few words before the cursor (including the
// half-typed one) and returns tags that contain them, so "down"
// suggests "Unit Down", "Shutdown Alarm", etc.
// ============================================================

const SUGGEST_MIN_CHARS = 2;
const SUGGEST_LOOKBACK_WORDS = 3;

const words = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// How well one typed word fits a tag. 0 = no match.
const fragmentScore = (frag, tagWords, tagLower) => {
  const full = ALIASES[frag] ?? frag;
  if (tagWords.some((w) => w === full)) return 3; // exact word
  if (tagWords.some((w) => w.startsWith(full))) return 2; // start of a word
  if (full.length >= 3 && tagLower.includes(full)) return 1; // inside a word ("down" in "shutdown")
  return 0;
};

/**
 * @param {string} textBeforeCursor note text up to the caret
 * @param {Array} tags tag strings or { name } objects
 * @param {string[]} exclude tag names to leave out (already selected)
 * @param {number} limit max bubbles
 */
export const suggestTags = (textBeforeCursor, tags, exclude = [], limit = 8) => {
  if (!textBeforeCursor || !tags?.length) return [];

  // Stop at the end of a sentence so old suggestions don't linger
  const clause = textBeforeCursor.split(/[.!?;\n]/).pop();

  // Last few meaningful words; skip 1-letter fragments so bubbles stay
  // put while the next word is started
  const recent = words(clause)
    .filter((w) => !STOPWORDS.has(w) && w.length >= SUGGEST_MIN_CHARS)
    .slice(-SUGGEST_LOOKBACK_WORDS);
  const current = recent[recent.length - 1];
  if (!current) return [];

  const results = [];

  for (const tag of tags) {
    const name = getTagName(tag);
    if (!name || exclude.includes(name)) continue;

    const tagLower = name.toLowerCase();
    const tagWords = words(name);

    // The word being typed must match
    const currentScore = fragmentScore(current, tagWords, tagLower);
    if (!currentScore) continue;

    // Earlier words that also match ("blower mo") rank the tag higher
    const contextScore = recent
      .slice(0, -1)
      .reduce((sum, w) => sum + (fragmentScore(w, tagWords, tagLower) ? 1 : 0), 0);

    results.push({ name, score: currentScore + contextScore * 2 });
  }

  return results
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((r) => r.name);
};