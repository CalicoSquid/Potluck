# Potluck polish prototype

Branch: feat/potluck-usefulness-polish. Uses the existing native dev client; no new native dependencies, backend changes or production publication.

## Try on the phone

1. Start your usual development server from this checkout. Reload the dev client.
2. Open a recipe, switch to Shop, tick an ingredient and enable Amounts. Leave the recipe and reopen it: both should remain. Restart the dev app and check again.
3. Toggle pantry basics: salt/oil/water become available without affecting the original recipe list. Duplicate named ingredients share their checked state when switching quantities on/off. Recipes have separate lists; changed ingredient data clears stale ticks.
4. Check a recipe whose yield already says Serves: the label should appear only once. Garlic prep instructions should no longer become a malformed shopping item.
5. Lock in a dish. On the Done screen, after a short beat, a small copy of its photo travels into the three dots. The existing pulse starts after arrival. Tap the dots to open This Week. No new label or permanent icon has been added. This is a prototype for visual approval.
6. Sauce/stock, drink and side results have specific friendly reactions. A main served with sauce should not get sauce-only mockery. The wheel selection and its deliberate surprise rate are unchanged.

## Validation

Run npm run test:polish for ingredient, pantry, serving-label and contextual voice regressions plus JavaScript/JSX syntax checks. A local Android Metro export additionally checks module resolution/bundling. Device visual judgment and persistence testing remain essential.

Accessibility is deferred to a separate update. Previous pick, stricter selection, Admin builds, production OTA and store publication are out of scope.
