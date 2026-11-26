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

## In progress
- Best-possible-setup plan (quality gates, TypeScript, reviewer agents, snapshots, skills, workflow): drafted, waiting for owner OK

## Next
1. Apply the setup plan once approved
2. C) Redesign mockup (Profile, Shelf, Recipes, light + dark) → owner OK → implement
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
- Run supabase/migrations/20261126000000_harden_functions_and_indexes.sql in the SQL Editor
- server/: 4 npm audit findings (1 critical, 1 high), not fixed — ships to Render, needs owner OK
- app.json bundle id is still the placeholder com.yourname.shelf (must change before TestFlight)
- Heroes #1/#2 and the new water burst not yet verified on a device
