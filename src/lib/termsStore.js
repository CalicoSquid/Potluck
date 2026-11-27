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
    // `clock` arrived in vc10; a store written by vc9 has none, which means on.
    return { timeId: timeTermFor(v.timeId).id, rules: normalizeRules(v.rules), clock: v.clock !== false };
  } catch {
    return { timeId: DEFAULT_TIME_TERM, rules: [], clock: true };
  }
};

export const saveTerms = async ({ timeId, rules, clock }) => {
  try {
    await AsyncStorage.setItem(
      KEY,
      JSON.stringify({ timeId: timeTermFor(timeId).id, rules: normalizeRules(rules), clock: clock !== false }),
    );
  } catch {
    // Remembering is a convenience; the spin works without it.
  }
};
