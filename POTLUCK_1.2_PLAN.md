# Potluck 1.2.0 — "Savor Originals"

Base: `main` 330efe2 (1.1.0, versionCode 10). Target: **1.2.0, versionCode 11**, a fresh EAS production build (no OTA). The user uploads the AAB to Play.
Status: agreed in discussion on 2026-11-27. Nothing built yet.

## Idea
Savor Originals are rare finds in the app. Every Original you find is kept in your **Originals** collection forever (on this device), and the set grows each time a new Original goes up on getsavor.recipes. It's a fun side quest, **not a card-pull game**: Potluck stays a serious "what's for dinner" tool.

Guardrails (agreed):
- The jackpot rate is fixed (beginner 1 in 10 for the first 5 lifetime spins, then 1 in 25, none for the 10 spins after a hit). No pity timers, streaks, rerolls or nagging notifications.
- No "duplicate" feel-bad: a repeat find is just a good dinner ("Back again").
- No fanfare naming: the tab is just **Originals**, with a quiet `n / total` tag.
- Web and app users are worth the same. The collection is app-only for now, but the web is never sold as second best.

## Rules for an Original (agreed)
1. **Diet (House Rules) is always hard.** An Original that breaks the house rules never appears (policy: memory `potluck-diet-flag-policy`).
2. **Time, daypart and Mind the clock are waived for Originals in the app.** Every Original can appear: mains, sides, sweets, apple butter, sausages. The web keeps respecting all terms (no collection there to justify the exception), so the API takes this as an app-only switch.
3. **Revealed = collected.** It goes into Originals the moment it lands, with no lock-in needed.
4. **It never replaces tonight's pick by itself.** It only becomes tonight's verdict (This Week) if the user taps Lock it in. Spin again / 86 work as normal. Spinning past it leaves today's verdict untouched.
5. **Unfound first.** When a jackpot fires, the API picks from Originals this device hasn't found (that fit the diet). Once every fitting Original is found, it draws from all of them as "Back again" repeats.
6. **86 on an Original** keeps it in the collection and only stops it coming up again.
7. Copy when it misses the user's time/clock terms: "Not tonight's dinner, probably. But it's yours now." A fitting one reads like a normal jackpot.

## API work (worktree `C:\Projects\savor\api-potluck-dayparts`; pushing main deploys to Railway — ask first)
- `randomRecipe`: accept the found slugs (e.g. `foundOriginals: [String]`) and an app-only waiver (e.g. `originalTerms: "dietOnly"`), both only used when `luck` is set. Keep `appJackpots` counting server-side.
- Make **all 18 Originals** jackpot-eligible (today only 9 dinner mains + the cinnamon rolls). Check every Original record has a verified `diet` block; classify the missing ones with the existing rules + review flow.
- New query `potluckOriginals { slug title image diet url }` so the app's `/ total` and the collection grow without an app update.
- **Adding a new Original:** a script (extend `prepareOriginals.js` / `applyOriginals.js`) that creates the ownerless record with diet/totalMins tags, run as a step in the website release flow whenever a new Original goes live. Production writes need the user's OK, backup and restore command as always.
- No smoke-test writes against production.

## App work
1. **Jackpot request**: send `luck` from `RANDOM_RECIPE` (`src/apollo/queries.js`) using AsyncStorage counters (lifetime spins, spins since jackpot), plus found slugs and the waiver; request `potluckOriginal { slug url }`.
2. **Collection store**: AsyncStorage list of found Originals `{ slug, foundAt, terms snapshot, cached recipe }` so a found recipe opens offline. Survives a reinstall via Android Auto Backup (check `allowBackup` in the built manifest). Footer: "Want them forever? Save them to Savor."
3. **The moment** (SpinScreen / Centerpiece):
   - Sealing: the reel decelerates (no blur), haptic ticks slow with it, then a silent beat for "…hold on. That one's ours."
   - Gold rim and one shimmer sweep (never loops); a static rim with Reduce Motion.
   - "★ Savor Original" badge; jackpot / beginner's-luck lines ported from website `lib/potluckLuck.js`.
   - Haptics via `src/lib/haptics.js`: double heavy thump (~120 ms apart) on a jackpot; first find adds three soft settling ticks; a repeat gets the double thump only.
   - First find line: "Added to your Originals · n / total".
   - **First-find flight (to try; the user will judge the look and feel):** the dish photo flies into the header dots, reusing DoneScreen's `FilingFlight`.
4. **Gold dots** (`src/components/PotluckHeader.js`): a third colourway beside `DOT_COLORS` and `VOID_DOT_COLORS` (deep gold, amber, pale gold) and a gold version of `signatureVoid`. Shown **while an Original is on screen** (revealed on the reel, on Done after locking one in, on its recipe screen) and gone when it leaves; no "unread" flag. **All three dots breathe**, staggered ~120 ms, on the Void's 900/1100 ms curve. A tap while gold opens the Originals tab (like `voidPending` → Void). An 86 removes the Original from screen, so the Void state takes over cleanly.
5. **Sheet** (`AboutSheet`): **This Week · Originals · The Void**. The Originals tab only appears after the first find (never an empty 0 / n grid). Found Originals as recipe cards with when they were found; the `n / total` tag; tap → RecipeScreen with a Savor Original header, Get cooking, Save to Savor and a link to the blog story.
6. **Recipe screen for an Original**: opens in the app's RecipeScreen (the record has ingredients and steps), with the header and blog link.
7. **Dev-only forced jackpot** (like the web `?jackpot`), stripped from production builds; verify it's absent from the bundle.

## Also in 1.2 (from the earlier plan)
- "Spin again" on DoneScreen under the main action ("Tonight's pick stays until you lock in another"), matching the web.
- Reel feel: check Centerpiece's end-of-spin for the blur/snap the web had; decelerating ticks, no blur.
- Savor Original suggestion on DoneScreen (port `lib/potluckOriginalPick.js`): mains first, house-rules aware, rotates per device, never the Original just served. Decide whether it prefers unfound ones or is dropped in favour of the collection.

## Parked
- Gold Savor theme at 10 finds: wait for real data; can come later by OTA (it would count earlier finds). Needs the theme to exist in Savor first.
- Web: on Android only, a jackpot line "In the Potluck app, the Originals you find stay in your collection." Only if it reads well in the panel; separate web release.
- An Originals collection inside Savor itself.
- Server-side / account-backed collection.

## Progress
- 2026-11-27: checked read-only that all 18 Original records have verified diet flags and photos (vegan 4, GF 9, vegetarian 8, DF 13), so no data write was needed. API `63c6755` (pushed to main, live on Railway ~90 s later): `randomRecipe(collector, foundOriginals)`, `potluckOriginals` query, `appOriginalFinds` counter. Verified live with read-only calls (18 Originals; counter present).
- 2026-11-27: app side built on `feat/potluck-1.2-originals` (luck.js, originalsStore.js, sealing beat + gold reel, gold dots, Originals tab, Original recipe header, first-find flight, Spin again on Done, dev-only forced jackpot via long-press on the dots). Save/share of an Original uses its blog URL, never /r/<id>; API `bfeba1d` keeps Original records out of `sitemapRecipes`. The user tested it on the Honor phone (flight bug on later finds fixed). Dropped: the web's Original suggestion on Done (the collection is the discovery). Onboarding left unchanged so Originals stay a surprise. Version 1.2.0 / vc11; release notes in `assets/Potluck/Store listing/2026-11-27-v1.2.0/listing.md`.

## Release
Verify on the Honor phone through the dev client (`APP_ENV=development npx expo start --dev-client --port 8081`, no `--localhost`, then `adb reverse tcp:8081 tcp:8081`). Then versionCode 11, release notes in a new listing folder under `assets/Potluck/Store listing/`, EAS production build. Ask before building and before pushing. Check with the user whether vc10 is live first.
