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

## In progress
- (none) — ready for C

## Next
1. C) Redesign mockup (Profile, Shelf, Recipes, light + dark) → owner OK → implement
2. Device-test hero #1 + #2 (phone now; iPhone 13 sim when Xcode is ready) — gate for #3
3. Hero #3 Recipes loader + card→detail
4. Hero #4 Training ring-morph
5. Hero #5 Onboarding story
6. Streak milestone celebration (7/30/100)
7. Onboarding progress beat
8. Collapsing Recipes header
9. Weekly recap (after all hero moments)

## Skipped for now
What's-new sheet · parallax on hero cards

## Open questions
- Run in the SQL Editor (not yet confirmed): 20261126000000_harden_functions_and_indexes.sql, 20261126010000_training_types_slug_builtin_only.sql
- Restart Claude Code so the new agents, skills and hooks load
- Lint: 53 warnings (React Compiler hook rules, exhaustive-deps) to fix gradually, then make them errors
- App npm audit: 3 moderate left (build tooling, needs a breaking Expo downgrade). Server: 2 moderate qs advisories left
- Server: express-rate-limit warns its custom keyGenerator ignores IPv6 (pre-existing, ERR_ERL_KEY_GEN_IPV6)
- app.json extra.eas.projectId is still "YOUR-EAS-PROJECT-ID" (set by `eas init` before building)
- Heroes #1/#2 + water burst not yet verified on a device; snap.sh untested until Xcode is ready
