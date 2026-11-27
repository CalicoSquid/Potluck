// ── The Originals collection ──────────────────────────────────────────────────
// Every Savor Original this device has found on the wheel, kept for good
// (unlike This Week, which fades after 7 days). A find is collected the moment
// it lands on the reel; it only becomes tonight's pick if the user locks it in.
// Each entry keeps the whole recipe, so a found Original opens offline.
//
// "Forever" here means this device, plus Android Auto Backup on a reinstall.
// Savor is the place to keep recipes for good, and the collection says so.

import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "potluck_originals_v1";
// The full set (from the potluckOriginals query), cached for "n / total" and
// the dev-only forced jackpot. Refreshed whenever the sheet or a find asks.
const SET_KEY = "potluck_originals_set_v1";

const slugOf = (recipe) => recipe?.potluckOriginal?.slug || null;

// Pure: entries de-duplicated by slug, oldest find first, junk dropped.
export const normalizeFound = (list) => {
  const bySlug = new Map();
  for (const e of Array.isArray(list) ? list : []) {
    const slug = e?.slug || slugOf(e?.recipe);
    if (typeof slug !== "string" || !slug || bySlug.has(slug)) continue;
    bySlug.set(slug, {
      slug,
      foundAt: typeof e.foundAt === "number" ? e.foundAt : 0,
      recipe: e.recipe && typeof e.recipe === "object" ? e.recipe : null,
    });
  }
  return [...bySlug.values()].sort((a, b) => a.foundAt - b.foundAt);
};

export const loadFound = async () => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return normalizeFound(raw ? JSON.parse(raw) : []);
  } catch {
    // A damaged store hides the collection; it never breaks a spin.
    return [];
  }
};

export const foundSlugs = async () => (await loadFound()).map((e) => e.slug);

// Collect a revealed Original. Returns { isNew, count } — count is the
// collection size after this find. A repeat refreshes the stored recipe
// (it may have been corrected since) but keeps the first foundAt.
export const collectOriginal = async (recipe) => {
  const slug = slugOf(recipe);
  const found = await loadFound();
  if (!slug) return { isNew: false, count: found.length };
  const existing = found.find((e) => e.slug === slug);
  const next = existing
    ? found.map((e) => (e.slug === slug ? { ...e, recipe } : e))
    : [...found, { slug, foundAt: Date.now(), recipe }];
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Not saved this time; the next find of it will count as new again.
  }
  return { isNew: !existing, count: next.length };
};

export const loadOriginalsSet = async () => {
  try {
    const raw = await AsyncStorage.getItem(SET_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((r) => slugOf(r)) : [];
  } catch {
    return [];
  }
};

export const saveOriginalsSet = async (list) => {
  if (!Array.isArray(list) || !list.length) return;
  try {
    await AsyncStorage.setItem(SET_KEY, JSON.stringify(list.filter((r) => slugOf(r))));
  } catch {
    // The total just stays at its last known value.
  }
};

// Pure: the "/ total" the collection shows. Never below what's been found
// (an Original could leave the set; a find is still a find).
export const originalsTotal = (set, foundCount) =>
  Math.max(Array.isArray(set) ? set.length : 0, foundCount || 0);
