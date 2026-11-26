// ── Text tidying ──────────────────────────────────────────────────────────────
// Scraped ingredient lines arrive with artefacts like "1 clove garlic
// ((minced))" or "( , drained)". Pure (no imports) so polish-checks can load it.

export const tidyLine = (s) => {
  if (typeof s !== "string") return s;
  let out = s;
  // Collapse nested/doubled brackets: "((minced))" → "(minced)".
  for (let i = 0; i < 3; i++) out = out.replace(/\(\s*\(([^()]*)\)\s*\)/g, "($1)");
  // Flatten a bracket inside a bracket: "(minced (about 1/2 tsp))" →
  // "(minced, about 1/2 tsp)".
  for (let i = 0; i < 3; i++) {
    out = out.replace(/\(([^()]*)\(([^()]*)\)([^()]*)\)/g, (_, a, b, c) => {
      const head = a.trim().replace(/[,;]$/, "");
      const tail = c.trim();
      return `(${head}${head ? ", " : ""}${b.trim()}${tail ? ` ${tail}` : ""})`;
    });
  }
  return out
    .replace(/\(\s*[,;]\s*/g, "(")       // "(, drained" → "(drained"
    .replace(/\s*[,;]\s*\)/g, ")")       // "drained ,)" → "drained)"
    .replace(/\(\s*\)/g, "")             // empty "()"
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s{2,}/g, " ")
    .trim();
};

// Which diet badges to show: verified flags only (true). Vegan covers
// vegetarian, so it replaces it rather than doubling up.
export const dietBadgeIds = (diet) => {
  if (!diet) return [];
  const ids = ["vegan", "vegetarian", "glutenFree", "dairyFree"].filter((id) => diet[id] === true);
  return ids.includes("vegan") ? ids.filter((id) => id !== "vegetarian") : ids;
};
