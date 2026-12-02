# Shelf — Plan
_Updated after every finished task and before any /clear._

## Goal
Awwwards-level polish + top-app usability; ship to TestFlight.
Stack: Expo SDK 58 · Reanimated 4 + Skia · Supabase · Express on Render · Anthropic API.

## Completed
- SDK 58 upgrade · kitchen theme · training days + AI builder
- Hero #1 Skia calorie ring (Profile) · Hero #2 shelf item drop (Shelf) — built, not yet device-verified
- Skills installed; design research (docs/DESIGN_PRINCIPLES.md)
- A) Claude Code setup: CLAUDE.md, PLAN.md, scripts/regression-greps.sh (AST checks), .claude/settings.json (secret deny rules + failures-only test hook), status line, cheat sheet. All 207 skills kept enabled.
- B) Code health: fixes for hero celebrations, shelf swipe-delete, unchecked/silent writes, stale data; ring glow + particle clipping; water-goal burst; Expo patch updates. expo-doctor 20/20, iOS export OK, tests 110/110, greps clean.
- B follow-up (committed): DB hardening migration written (owner runs it); critical/high npm audit findings fixed in app (3 moderate left, build tooling only)
- Setup plan: ESLint + Prettier (format/lint hook after edits, regression+test gate before stopping), TypeScript (allowJs; theme, targets, trainingConstants, trainingDay, all contexts converted), design-critic + code-reviewer agents, shelf-verify + shelf-design skills, theme/motion.ts, scripts/snap.sh + dev-only links (shelf://dev/<screen>), CLAUDE.md workflow. Code review run; its 2 findings fixed.
- Server: non-breaking npm audit fix (body-parser, proxy-addr, qs, ip-address); /health 200, auth rejects missing/invalid tokens 401
- Bundle id: com.anthonykeyrouz.shelf
- Branch pushed to origin/sdk-58-redesign (backup; main untouched)
- Migrations 20261126000000 (hardening) + 20261126010000 (slug built-in only) run by owner
- Picker data fixes (f74d170): wheels no longer save their minimum when a screen leaves; ruler opens on the right value. Verified on the iPhone 13 sim.
- Review list A) (2026-11-30): back on Pace + Training setup; "Lose 0.4 kg per week" rate text; weight number sized to its value (no gap); height layouts same height in cm and ft+in; tighter training chip text; status bar follows theme via native-stack `statusBarStyle`; Sign Out tile matches; Training setup + Quick setup sheet use MaterialCommunityIcons (ICON.row token); neutral Clear all; GLOW tokens (8/16/0.28/0.42); shared KeyboardAvoider (only for a real on-screen keyboard, animated) in 18 screens; Review disclaimer de-duplicated. Checks pass; both reviewers run, findings fixed. Owner phone/sim check pending for everything except Shelf (tap automation was unavailable).
- Step 2 pace warnings (2026-11-30): the Review note + "Use suggested pace" already existed. Finished: `weeksForRate` rounds weeks up, so no preset tier can ever be faster than the limits (tested across weights and goal sizes); "Use suggested pace" now selects Steady. The note can now only come from an old saved timeframe (Edit Targets straight to Review). Trade-off: tiny goals (< 1 kg) run up to 2x slower than the tier's rate.

## In progress
- **Body-stats picker + custom macro split: implemented, waiting for the owner's phone check.** Onboarding and Settings → Edit Targets (same screens). kg|lb ruler (0.1 kg / 0.5 lb, UI-thread live number, tap to type), cm wheel or linked ft+in wheels, one unit toggle writing profiles.unit_system; canonical kg/cm, exact factors (lib/bodyUnits.ts), commit only on a real drag. Review: Recommended|Custom split (lib/macroSplit.ts: always 100%, proportional rebalance from the drag's start, grams within 1%), typed calories with a safe floor, calm soft notes + hard limits, pace note, disclaimer. Save via lib/saveTargets.ts (drops only a missing column; refuses a custom split without its columns; optimistic with rollback). **Migration 20261129010000_macro_split.sql pushed (owner-approved).** Reviewed by code-reviewer + design-critic once; findings fixed, not re-reviewed.
- **Phase plan (owner, 2026-11-29):** 1 Targets → CP1 · 2 Tools · 3 Optimize → CP2 (Profile phone test) · 4 Brainstorm → CP3 · 5 Test harness · 6 Shelf → CP4 · then Recipes, Training, Settings, onboarding, one checkpoint each.
- **Phase 1 Targets: done, waiting at CHECKPOINT 1.** Cause: targets are computed once at onboarding and stored on profiles; the owner's were saved by the Aug formula (uncapped gain surplus, no fiber cap, calories not re-derived) and never recomputed. New `macrosForCalories` (protein 2.0/1.6/1.8 g/kg by goal up to 2.2, fat 25-30% ≥0.6 g/kg, carbs capped 4/5/6 g/kg, surplus → protein → fat → carbs last), `TARGETS_VERSION` + `refreshedTargets` recompute stale stored targets on app start (skips hand-typed ones: `targets_custom`). Migration 20261129000000 applied (history repaired via CLI). **v2 (owner):** carbs never pass their cap; when the estimate doesn't fit the caps, or TDEE > 45 kcal/kg/day, the target is the capped sum and Profile/Review show "This looks high for your stats. Check your activity level" linking to the Activity step; activity picker rewritten with plain-language examples. `npm run targets -- weight=… height=… age=… sex=… activity=… goal=…` explains any account.
- C) Mockup v2 approved with 3 fixes (https://claude.ai/artifact/DXspyMUTNaxfbXKqtk2nyg). Order: Profile → Shelf → Recipes.
  - **Profile: implemented, waiting for the owner's phone check.** Don't start Shelf before their OK.
  - App-wide polish brief (owner, 2026-11-29), screen by screen: Profile → Shelf → Recipes → Training, Settings, onboarding. Each screen: one primary action, core actions ≤2 taps, feedback on every tap, a short non-blocking reward for key actions, skeletons not blanks, friendly empty states, Reduce Motion, 60fps on iPhone 12; design-critic + code-reviewer after each; stop for a phone test after each.
  - Profile rewards pass (two review rounds, findings fixed): protein/fiber check + dot burst when the bar fills; new meal row slides in with a warm tint; rewards only on a crossing caused by logging (computed with the fetch, newest request only, none on cold start/day change/target edits); water rewards on server-confirmed totals, compared as displayed; one haptic max (none after a fresh log, which already buzzed); VoiceOver announcements queued; meals/water keep their data while refreshing; TargetsEmpty ghost ring with the gradient "Set targets"; EmptyState primitive; past days say "Log today".
  - Crash fixed (c82554a): Skia 2.x paths are immutable, so `Skia.Path.Make().addCircle` was undefined on device. Now `Skia.Path.Circle`; ring is TypeScript; `skia-path` regression rule flags any `Skia.Path.Make()`; CalorieRing error boundary falls back to an SVG ring.
  - Motion pass (both reviewers run, findings fixed): ring gives on a horizontal drag and slides in from the side on any day change, numbers dim until the day's meals load; water adds are optimistic with a small pop; tab pill and training chip spring to size with clipped content and colour cross-fade; chips/week strip cross-fade (CSS transitions shortened under Reduce Motion via hooks/useTransitionMs); entrance replays once per day + pull-to-refresh, not on every tab switch; Skia canvas memoised away from the count-up.
  - Carb change now depends on day intensity only: rest −15%, light 0, moderate +10%, hard +25% (one table in lib/trainingConstants, shown via lib/targets). `training_types.carb_multiplier` is no longer read.
  - New shared pieces: theme/layout.ts, redesign color tokens, InkButton, floating tab bar (all 3 tabs), restyled BottomSheet.
  - Checks: lint 0 errors, tsc, tests 121/121, greps, expo-doctor 20/20, iOS export. code-reviewer + design-critic run and findings fixed (code only; no screenshots).
- Fix (2) for Recipes: diet chip comes only from the saved diet; none saved = no chip; never conflicts with listed recipes.
- Fix (3) for Recipes: every recipe card shows kcal and P/C/F in one layout.

## Next
- **Habit picks (owner, 2026-12-01):** wave 1 = A Same as yesterday, B Cooked it, C A kind streak, D Milestones (build after Optimize, one idea at a time, checkpoint after each). B: editable confirm sheet + undo, every write checks errors. C: no "streak lost" screen. D: only after a real log, Reduce Motion fallbacks. Wave 2 = K, E, F. Wave 3 = H, I, J, G (J early if cheap).
- **Step 4 Optimize: done, waiting at CHECKPOINT 4 (2026-12-01).** Commits: icons 72c12f3, Profile fetches 9c0d0ea, Reanimated/RNGH APIs 2bb6572, lint b56055c, Anthropic costs a3e6c3b + 7cb4766 (per-user answer cache), Render server e1692df, Supabase migration 20261201000000_rls_initplan_and_indexes.sql (owner runs; not applied). Owner to-dos: run the migration (step 0 check first), run `node scripts/cost-eval.mjs --yes` (~$1) then set MODEL_/EFFORT_ per route on Render, set COST_REPORT_TOKEN and SHELF_API_URL, phone-test taps/swipes after the gesture-hook change, check 60 fps. Follow-ups: /food-search is unauthenticated (needs the app to send its token first, then requireAuth); training preset/emoji icons in TrainingScreen still show user emoji (data, not icons). Original approval: Areas, one commit each: icons (one set), Profile fetches (training-types cache invalidated on edit, streak refetch after a log, streaks longer than the window still right), deprecated animation APIs, lint, Anthropic cost audit (cheapest passing model per call, prompt caching, max_tokens caps, cache identical inputs, keep requireAuth + costLimiter, cost per active user per day before/after), Render server (IPv6 rate-limit key, compression, timeouts, error shapes, keep-warm), Supabase EXPLAIN + index SQL. Stop at Checkpoint 4 with a before/after table. Owner checks 60 fps on phone.
- ~~CHECKPOINT 5~~ (done): (1) pick habit ideas from https://claude.ai/artifact/Kz6ef9BCrXMoXENGxXqncd (A–K; suggested first: A Same as yesterday, B Cooked it, C A kind streak, D milestones); (2) approve the Step 4 optimize plan. Optimize audit (2026-11-30, measured on the iOS export): JS bundle 5.8 MB Hermes, assets 4.7 MB of which MaterialCommunityIcons font is 1.3 MB for 8 icons and Ionicons ~0.4 MB for 1 (tab bar); Profile runs 5 queries on every tab focus (incl. up to 1000 streak rows and the rarely-changing training types); runOnJS in 6 files and Gesture.* builders in 9 (Reanimated 4 / RNGH 3 deprecations); lint 50 warnings: 18 immutability (Reanimated .value), 13 exhaustive-deps, 5 set-state-in-effect, 5 use-memo, 5 unused vars, 2 duplicate imports.
- **New app icon and splash artwork in the Oat & Tomato palette, then native rebuild** (see docs/ART_NEEDED.md). Splash/adaptive-icon background is already #1A1613 in app.json.
0. **Color refresh applied: B Oat & Tomato (owner, 2026-11-30)** with the two tweaks: gradient ends in coral (#FFC46B → #FF9A57 → #FF7A59), protein is a berry (#901B5A light / #CD2780 dark); macros sit on four lightness steps (≥1.42:1 apart in both themes); destructive red is its own token (#B0333A / #FF9494), delete confirmations only. New text-safe tokens accentText + toastAction (orange `primary` failed AA as link text). All colors in app/theme/; new `hard-color` regression rule proves none elsewhere (GradientTestScreen deleted). Before/after board on the mockup canvas. Screens captured light + dark in docs/snapshots/2026-11-30 via a dev-only CDP handle (`__shelfDev`, navigation/devLinking.ts). Sign-in screenshots skipped for now (owner, 2026-11-30). Pace decimals: exact, trailing zeros trimmed, max two (owner confirmed).
   - **Gradient bug fixed:** `StyleSheet.absoluteFillObject` was removed in RN 0.88, so every LinearGradient (gradient buttons, Training hero, recipe cards) and the bottom-sheet backdrop had no size: buttons showed flat yellow. Now `StyleSheet.absoluteFill`; new `absolute-fill` regression rule. Macro colors no longer used as decorative accents (Shelf, onboarding, Settings, logging icons → accentText; pantry dots → primary); destructive red removed from the offline icon, privacy info and water Reset. Splash/adaptive-icon background → #1A1613 (needs a native rebuild; the splash.png artwork itself is still the old one). Ring arc not shown in shots (0 kcal today; I don't log meals on the owner's account).
   - Pace screen now shows the real rate the whole-week timeframe gives, plus the weeks ("Lose 0.4 kg per week for 28 weeks"); `pacePlan`/`paceRateLabel` in lib/targets.ts, tested against calculateTargets.
1. C) owner phone check on Profile → Shelf → Recipes
2. Server: rate limiter keys by user id / ipKeyGenerator (IPv6 bypass, protects Anthropic bill); test locally, no merge
3. Device-test hero #1 + #2 (phone now; iPhone 13 sim when Xcode is ready) — gate for #3
4. Hero #3 Recipes loader + card→detail
5. Hero #4 Training ring-morph
6. Hero #5 Onboarding story
7. Streak milestone celebration (7/30/100)
8. Onboarding progress beat
9. Collapsing Recipes header
10. Weekly recap (after all hero moments)

## Skipped for now
What's-new sheet · parallax on hero cards

## Open questions
- Onboarding shell (QuestionHeader/QuestionScreenLayout) still uses its own text sizes (32/16/12): fix in the onboarding phase
- Animated TextInput `text` prop (ruler number, split %/g) needs a device check on Reanimated 4.7 / Fabric
- Logging always saves to today (lib/mealLogs.js). Backdated logging would need the selected date passed through the log flow
- Skills: context7 + expo plugin MCPs need /mcp sign-in; playwright reconnects via /mcp (its first-run npx download timed out at session start). Superpowers' skills are copied to ~/.claude/skills and the plugin is disabled, because its SessionStart hook conflicts with CLAUDE.md
- runOnJS (deprecated in Reanimated 4) still used in PantryTag, GradientPressable, SelectableCard, RecipeCard, IntensitySlider, TrainingScreen; RNGH 3 marks `Gesture.Pan()` builders deprecated too. Migrate when those files are touched.
- Superpowers 7.0.2 installed (official marketplace, obra/superpowers @22f0b46): 15 skills + a SessionStart hook that injects its using-superpowers guide into every new session
- TrainingScreen treats a failed week read as an empty week and offers Quick setup, which would overwrite the saved week (older bug, fix next time that screen is touched)
- Days saved earlier as a Rest type with Moderate intensity now read +10% until the type is re-picked
- Design leftovers: shared input/error-box spacing is off the 8-pt grid; some celebration timings aren't in theme/motion
- Lint: 41 warnings (React Compiler hook rules, exhaustive-deps) to fix gradually, then make them errors
- App npm audit: 3 moderate left (build tooling, needs a breaking Expo downgrade). Server: 2 moderate qs advisories left
- app.json extra.eas.projectId is still "YOUR-EAS-PROJECT-ID" (set by `eas init` before building)
- Heroes #1/#2 + water burst not yet verified on a device; snap.sh untested until Xcode is ready
