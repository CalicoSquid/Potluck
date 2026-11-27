// ── The jackpot, from the device's side ───────────────────────────────────────
// The server rolls (1 in 25, or 1 in 10 for "beginner" luck), and only when a
// spin asks for luck. This file decides what to ask for, from this device's
// own spin counts, and holds the jackpot's voice. Same rules as the web
// (website src/lib/potluckLuck.js, agreed 27 Nov 2026):
//   - the first 5 lifetime spins ask for beginner's luck: better odds, never a
//     guarantee, so it stays real
//   - after a jackpot, the next 10 spins ask for no luck at all, so two
//     jackpots never land close together (that's what feels rigged)
// In the app a jackpot is a find for the Originals collection (see
// originalsStore.js), so spins also send `collector: true` and the found
// slugs: the server then waives the clock and time for Originals (never the
// House Rules) and prefers ones this device hasn't found.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { pick } from "./spinCopy";

const KEY = "potluck_luck_v1";
export const BEGINNER_SPINS = 5;
const COOLDOWN_SPINS = 10;

// { lifetime: number, since: number | null } — `since` is null until the
// first jackpot, i.e. "no cooldown running".
const load = async () => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : {};
    return {
      lifetime: Number.isInteger(v.lifetime) && v.lifetime >= 0 ? v.lifetime : 0,
      since: Number.isInteger(v.since) && v.since >= 0 ? v.since : null,
    };
  } catch {
    return { lifetime: 0, since: null };
  }
};

// What a spin from these counts asks the server for: "beginner", "normal" or
// null. Pure, so the checks script can test it.
export const luckFor = ({ lifetime = 0, since = null } = {}) => {
  if (since !== null && since < COOLDOWN_SPINS) return null;
  return lifetime < BEGINNER_SPINS ? "beginner" : "normal";
};

// The counts after a successful spin. Pure.
export const afterSpin = ({ lifetime = 0, since = null } = {}, jackpot) => ({
  lifetime: lifetime + 1,
  since: jackpot ? 0 : since === null ? null : since + 1,
});

export const luckForNextSpin = async () => luckFor(await load());

// After every successful spin. Returns the new lifetime count (the jackpot
// line uses it to tell beginner's luck from the real thing).
export const recordSpin = async (jackpot) => {
  const next = afterSpin(await load(), jackpot);
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Without storage every spin simply asks for beginner's luck.
  }
  return next.lifetime;
};

// ── Voice (shared with the web) ───────────────────────────────────────────────
const JACKPOT_LINES = [
  "Jackpot. This one's ours, and it's the good stuff.",
  "The universe has impeccable taste. Tonight, so do you.",
  "Out of a thousand dinners, I picked one of ours. Make it count.",
  "A Savor Original. I'd cook it, if I had hands.",
  "The stars aligned. Specifically, around this.",
];
const BEGINNER_LINES = [
  "Beginner's luck. Don't get used to it.",
  "First time here and you hit one of ours? Beginner's luck. Enjoy it.",
  "Beginner's luck. The universe is showing off.",
];
// A repeat find is just a good dinner, never a "duplicate".
const REPEAT_LINES = [
  "Back again. Good taste.",
  "This one again. The universe has a favourite.",
  "You've met. Now cook it.",
];
// App only: an Original may ignore the clock and the time (it's a find, not
// a replacement dinner), so the verdict owns it when it does.
export const OFF_TERMS_LINE = "Not tonight's dinner, probably. But it's yours now.";

export const jackpotLine = ({ lifetime, isNew, fitsTerms }) => {
  if (!isNew) return pick(REPEAT_LINES);
  if (!fitsTerms) return OFF_TERMS_LINE;
  return lifetime <= BEGINNER_SPINS ? pick(BEGINNER_LINES) : pick(JACKPOT_LINES);
};

export const JACKPOT_86_LINE = "You 86'd a Savor Original. I'll pretend I didn't see that.";
export const JACKPOT_SEALING_LINE = "…hold on. That one's ours.";
// total 0 = the full set has never loaded (offline first run): leave it out
// rather than claim "1 / 1".
export const foundLine = (count, total) =>
  total > 0
    ? `Added to your Originals · ${count} / ${Math.max(total, count)}`
    : "Added to your Originals";
