// ── Funnel events ─────────────────────────────────────────────────────────────
// Anonymous, coarse product milestones so 1.1.0 can be judged on whether people
// stay: app opens, three spins, lock-ins, recipe opens, Savor hand-offs,
// theme claims, shares. No account, no device id, no IP-derived data — only a
// random token generated on this install (hashed server-side with an "app:"
// prefix, kept apart from the website's counters).
//
// The endpoint lives at the API *root*. The website once appended to its
// GraphQL URL and every event 400'd at /graphql/potluck-event for months; the
// origin is taken explicitly here so that can't happen.

import AsyncStorage from "@react-native-async-storage/async-storage";

const API = process.env.EXPO_PUBLIC_APOLLO_URI || "https://savor-app-server-gql-production.up.railway.app";
const ORIGIN = (String(API).match(/^https?:\/\/[^/]+/) || [""])[0];
const ENDPOINT = `${ORIGIN}/potluck-event`;
const ID_KEY = "potluck_install_token_v1";

let tokenPromise = null;
const installToken = () => {
  if (!tokenPromise) {
    tokenPromise = (async () => {
      try {
        const existing = await AsyncStorage.getItem(ID_KEY);
        if (existing) return existing;
        const rand = () => Math.random().toString(36).slice(2, 10);
        const token = `pl-app-${Date.now().toString(36)}-${rand()}${rand()}`;
        await AsyncStorage.setItem(ID_KEY, token);
        return token;
      } catch {
        return null;
      }
    })();
  }
  return tokenPromise;
};

export const EVENTS = ["visit", "three_spins", "lock_in", "recipe_click", "savor_click", "theme_claim_click", "share"];

// Fire and forget. Tracking must never slow down or break the product.
export const track = (event) => {
  if (!EVENTS.includes(event) || !ORIGIN) return;
  installToken()
    .then((visitorId) =>
      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event, visitorId, source: "app" }),
      }),
    )
    .catch(() => {});
};
