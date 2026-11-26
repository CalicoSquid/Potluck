# Potluck 1.1.0 — "You set the terms"

Branch: `feat/potluck-1.1-terms` (from `feat/potluck-usefulness-polish`, which is vc8 plus the unreleased polish prototype).
This is a full Play Store release: version **1.1.0**, versionCode **9**, new native build. It does not go out as an OTA update.

## Why
People uninstall after a few spins because the picks ignore time and diet. The backend fixes are **live** (API `b7bef6d`, 2026-11-26):
- `randomRecipe(daypart, excludeIds, maxMinutes: Int, rules: [String])`. Rules are `vegetarian`, `vegan`, `glutenFree`, `dairyFree` and `pescatarian`. Each is a hard limit that only matches verified flags. An unknown rule name returns an error. When nothing matches, the result is `null`.
- `Recipe.diet { vegetarian vegan glutenFree dairyFree pescatarian }` (true / false / null).
- Clean dayparts: surprise spins are meals only. `totalMins` is set on every shared recipe. A job enriches new shares within about 10 minutes.
- The website shipped the time option on 2026-11-26 (see `website-potluck-time`, `src/pages/Potluck.jsx`). Match its copy and behaviour.

## Must-have
1. **Time option** on SpinScreen: 20 min / 30 min / 1 hour / Any (`maxMinutes` 20/30/60/none). Remember the choice in AsyncStorage. Voice lines: "20 minutes. Be quick." / "Half an hour. Reasonable." / "An hour, tops." / "Time is a construct."
2. **House Rules:** a pill next to the time options (e.g. "🌱 Veg · GF") that opens a sheet with toggles for vegetarian, vegan, gluten-free and dairy-free. Remember them in AsyncStorage and send them as `rules`. Copy: "The universe respects your boundaries. Mostly."
3. **Empty result:** when the response is `null`, show a voice line such as "Even the cosmos has limits. Loosen a term." Before showing it, retry once with no `excludeIds`.
4. **Changing terms after a reveal:** the verdict dims, the kicker reads "New terms. Spin to renegotiate.", and Spin becomes the primary button again. The card stays tappable.
5. **Onboarding** (OnboardingSheet): add one step, "Any house rules?", so the first spin is already personal. *(Decision pending; recommended.)*
6. **Diet badges** on RecipeScreen, read from `diet` (add `diet { … }` to `RANDOM_RECIPE` in `src/apollo/queries.js`).
7. **Funnel events:** POST `{event, visitorId, source:"app"}` to `<API root>/potluck-event`. Use the root URL, not the GraphQL path; the website lost every event to `/graphql/potluck-event` from August to November 2026. Send `source:"app"` on `randomRecipe` too. Events: `visit`, `three_spins`, `recipe_click`, `savor_click`, `theme_claim_click`, `share`, `void_tease`. The API needs a small change to count app events separately.
8. **Display fixes:** collapse doubled brackets ("((minced))") and show `ingredientGroups` section headings.

## Should-have
- Make the header compact (smaller wordmark) after the first spin of a session.
- Reword "Lock it in · Your one save for today" (it reads as a limit) to something like "Tonight's verdict". *(The one-lock-per-day decision is pending.)*
- Include the polish-prototype work (shop persistence, filing animation, contextual voice) once the user has approved it on device. Drop the side/sauce voice lines: sides no longer come up in spins.

## Decisions (2026-11-26)
1. Onboarding asks for House Rules: **yes**.
2. Lock-in: **keep one per day** (reword the label, but keep the mechanic).
3. Polish prototype: **included** (the branch is built on it). Drop the side/sauce voice lines.
4. Dinner reminder notification: **later** (not decided; no permission in 1.1.0).

## Progress
- Step 1 done (`19d0fc4`): terms.js, termsStore.js, test:polish checks.
- Step 2 done (`ce4e7d7`): the query sends source/maxMinutes/rules and asks for diet and ingredientGroups; SpinScreen loads saved terms and shows the no-match line. Verified on the device against the live API on 2026-11-26.
- Step 3 done: TermsBar + HouseRulesSheet + stale verdict (`3578bd2`), compact rules pill and the dev-only onboarding replay via a wheel long-press (`5545a36`), compact wordmark after the first reveal (`f355e80`), House Rules ribbing lines (`aee1bf9`).
- Step 4 done: the onboarding House Rules step (`5545a36`), diet badges, ingredient section headings and tidier lines (`d1291bb`).
- Step 5 done: app funnel events (`b893573`). API `c80d48c` (separate app counters) was deployed 2026-11-26, and an appOpens event was verified arriving.
- Copy tidy-up done: lock subtitle "Make it tonight's verdict" / "Overrules today's verdict"; the side/sauce/drink voice lines are removed.
- Next: full device review (including a fresh install for onboarding), then the 1.1.0 (vc9) version bump, the EAS production build, and the Play listing.

## Later (1.2)
The week plan (5 dinners plus one combined shopping list, handed to Savor), the ingredient-level Void ("banish mushrooms"), and the "ones that got away" history.

## Build order
1. `src/lib/terms.js`: time and rules state, AsyncStorage, and voice lines. Add tests next to `test:polish`.
2. Query and SpinScreen wiring: `maxMinutes`, `rules`, null handling, the stale verdict.
3. A `TermsBar` component (time chips and House Rules pill) and a `HouseRulesSheet`.
4. Onboarding step and RecipeScreen badges.
5. `src/lib/events.js` plus the API `source` split.
6. Display fixes, then the header and copy polish.
7. Device review on the dev client, then the version bump, then the EAS production build, then the Play listing (new screenshots for terms and rules).

## Dev setup that works
Run `APP_ENV=development npx expo start --dev-client --port 8081` from this folder (no `--localhost`). Then run `adb reverse tcp:8081 tcp:8081` and `adb shell am start -a android.intent.action.VIEW -d "exp+potluck-by-savor://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081" com.calicosquid.savorpotluck.dev`. The installed dev client is vc7, from 2026-10-05; rebuild it if a native dependency changes. Note that spins made in dev count toward the production spin counter.
