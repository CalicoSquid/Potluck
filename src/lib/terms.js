// ── The terms ─────────────────────────────────────────────────────────────────
// "You set the terms. The universe makes the call." Pure data + helpers for the
// Time term and House Rules (no imports, so scripts/polish-checks.cjs can load
// it). Persistence lives in termsStore.js.
//
// Server contract (API b7bef6d): randomRecipe(maxMinutes: Int, rules: [String])
// — both hard limits; rules match only verified diet flags; an unknown rule is
// an error; no match returns null. Copy matches the website (2026-11-26).

export const TIME_TERMS = [
  { id: "20", label: "20 min", maxMinutes: 20, line: "20 minutes. Be quick." },
  { id: "30", label: "30 min", maxMinutes: 30, line: "Half an hour. Reasonable." },
  { id: "60", label: "1 hour", maxMinutes: 60, line: "An hour, tops." },
  { id: "any", label: "Any", maxMinutes: null, line: "Time is a construct." },
];
export const DEFAULT_TIME_TERM = "any";

// Order = display order. `short` is for the compact pill.
export const HOUSE_RULES = [
  { id: "vegetarian", label: "Vegetarian", short: "Veg", emoji: "🌱" },
  { id: "vegan", label: "Vegan", short: "Vegan", emoji: "🌿" },
  { id: "glutenFree", label: "Gluten-free", short: "GF", emoji: "🌾" },
  { id: "dairyFree", label: "Dairy-free", short: "DF", emoji: "🥛" },
];

export const HOUSE_RULES_LINES = {
  none: "No house rules. The universe is delighted.",
  some: "The universe respects your boundaries. Mostly.",
};

export const NO_MATCH_LINES = [
  "Even the cosmos has limits. Loosen a term.",
  "Nothing survived celestial review on those terms.",
  "The universe checked. Give it a little more room.",
];

export const STALE_KICKER = "New terms. Spin to renegotiate.";

export const timeTermFor = (id) =>
  TIME_TERMS.find((t) => t.id === id) || TIME_TERMS.find((t) => t.id === DEFAULT_TIME_TERM);

// Known rule ids only, de-duplicated, in display order. Vegan implies
// vegetarian, so vegetarian is dropped when vegan is on (one pill, same pool).
export const normalizeRules = (rules) => {
  const set = new Set(Array.isArray(rules) ? rules : []);
  if (set.has("vegan")) set.delete("vegetarian");
  return HOUSE_RULES.map((r) => r.id).filter((id) => set.has(id));
};

// Variables for RANDOM_RECIPE. Omits terms that aren't set so an "Any, no
// rules" spin sends exactly the request older builds sent.
export const termVariables = (timeId, rules) => {
  const vars = {};
  const t = timeTermFor(timeId);
  if (t.maxMinutes) vars.maxMinutes = t.maxMinutes;
  const r = normalizeRules(rules);
  if (r.length) vars.rules = r;
  return vars;
};

// Pill text: "🌱 Veg" for one rule, icons only for more ("🌱🌾") so the pill
// never squeezes the time chips; null when no rules are set.
export const rulesPillLabel = (rules) => {
  const r = normalizeRules(rules).map((id) => HOUSE_RULES.find((h) => h.id === id));
  if (!r.length) return null;
  if (r.length === 1) return `${r[0].emoji} ${r[0].short}`;
  return r.map((x) => x.emoji).join("");
};

// Full names for accessibility, e.g. "Vegetarian, Gluten-free".
export const rulesSpokenLabel = (rules) =>
  normalizeRules(rules).map((id) => HOUSE_RULES.find((h) => h.id === id).label).join(", ");

export const sameTerms = (a, b) =>
  timeTermFor(a?.timeId).id === timeTermFor(b?.timeId).id &&
  normalizeRules(a?.rules).join() === normalizeRules(b?.rules).join();
