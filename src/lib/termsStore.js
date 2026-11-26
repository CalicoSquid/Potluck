// ── Terms persistence ─────────────────────────────────────────────────────────
// The Time term and House Rules are set once and remembered. Fails open: a
// damaged store means "Any, no rules", never a blank wheel.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_TIME_TERM, normalizeRules, timeTermFor } from "./terms";

const KEY = "potluck_terms_v1";

export const loadTerms = async () => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : {};
    return { timeId: timeTermFor(v.timeId).id, rules: normalizeRules(v.rules) };
  } catch {
    return { timeId: DEFAULT_TIME_TERM, rules: [] };
  }
};

export const saveTerms = async ({ timeId, rules }) => {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ timeId: timeTermFor(timeId).id, rules: normalizeRules(rules) }));
  } catch {
    // Remembering is a convenience; the spin works without it.
  }
};
