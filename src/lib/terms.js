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

// The universe has opinions about your house rules. Friendly ribbing, never a
// lecture: exact combinations first, then a fallback by count.
const RULES_RIBBING = {
  "": "No house rules. The universe is delighted. Chaos it is.",
  vegetarian: "Vegetarian. The cows send their regards.",
  vegan: "Vegan. The universe has hidden the cheese. You're welcome.",
  glutenFree: "Gluten-free. Bread has been informed. It's taking it badly.",
  dairyFree: "Dairy-free. Somewhere, a cheese board weeps quietly.",
  "vegetarian,glutenFree": "Vegetarian and gluten-free. The universe rolls up its sleeves.",
  "vegetarian,dairyFree": "Vegetarian, hold the dairy. Bold. The cosmos approves.",
  "vegan,glutenFree": "Vegan and gluten-free. Fate accepts the challenge.",
  "glutenFree,dairyFree": "No gluten, no dairy. The universe is checking the back of every packet.",
  "vegan,dairyFree": "Vegan and dairy-free. The universe notes the redundancy. Respectfully.",
};

export const houseRulesLine = (rules) => {
  const r = normalizeRules(rules);
  const key = r.join(",");
  if (RULES_RIBBING[key]) return RULES_RIBBING[key];
  if (r.length >= 3) return "That's a lot of terms. The universe is taking notes. Small ones.";
  return "Noted, filed, respected. Mostly.";
};

// "Mind the clock" (1.1.0 vc10). On (the default): the spin asks for the
// current daypart, so mornings lean breakfast and evenings lean dinner. Off:
// no daypart is sent, and the server draws from any meal (breakfast, lunch or
// dinner — never dessert, snacks or sides). A standing preference, saved with
// the other terms. Changing it never makes a revealed dish stale: the clock
// was only ever a preference (the server surprises 20% of the time anyway).
export const CLOCK_TERM = {
  label: "Mind the clock",
  on: "Breakfast in the morning, dinner at night.",
  off: "Any meal, any hour. Pancakes at midnight? Fair.",
  ribbing: "Mealtimes are a social construct. Noted.",
};

export const mindsClock = (terms) => terms?.clock !== false;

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

// Does a revealed dish still satisfy new terms? Loosening a term (20 → 30
// min) shouldn't throw away a dish that still qualifies; only a term it now
// fails makes the verdict stale. `minutes` is the dish's total time (0 =
// unknown, which never satisfies a time limit — the server's rule too).
export const recipeFitsTerms = (recipe, terms, minutes) => {
  const t = timeTermFor(terms?.timeId);
  if (t.maxMinutes && !(minutes > 0 && minutes <= t.maxMinutes)) return false;
  return normalizeRules(terms?.rules).every((r) => recipe?.diet?.[r] === true);
};

export const sameTerms = (a, b) =>
  timeTermFor(a?.timeId).id === timeTermFor(b?.timeId).id &&
  normalizeRules(a?.rules).join() === normalizeRules(b?.rules).join() &&
  mindsClock(a) === mindsClock(b);
