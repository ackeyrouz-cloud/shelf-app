# Shelf

Food-first iOS app: pantry ("shelf") photo scan, AI recipes, meal logging,
macro targets, training-day adjustments, streaks. Goal: Awwwards-level polish,
then TestFlight. Live status lives in `PLAN.md`; design rationale in
`docs/DESIGN_PRINCIPLES.md`.

Stack: Expo SDK 58 · React Native 0.88 · Reanimated 4 + Skia 2 · Supabase ·
Node/Express backend on Render (holds the Anthropic key) · Manrope font.

## Folder map
```
app/                 Expo app (run all app commands from here)
  screens/           profile, shelf, recipes, logging, planning, training,
                     onboarding, settings (+ Auth/Loading at top level)
  components/        shared UI (SkiaCalorieRing, SpringPressable, BottomSheet…)
  context/           Auth, Profile, Pantry, Onboarding, Theme providers
  lib/               data + domain logic (Supabase calls, targets, streak…)
  lib/__tests__/     node:test suites (*.test.mjs)
  theme/             colors.js, gradients.js, fonts.js, common.js — the ONLY
                     source of colors/fonts/spacing
  navigation/        Root, MainTabs, MainStack, Onboarding navigators
server/              Express backend (`npm start`)
supabase/migrations/ SQL files — reference only, applied by hand (see rules)
docs/                long-form docs (design principles, specs)
scripts/             regression-greps.sh
```

## Commands
```
cd app && npx expo start              # dev server (press i for iOS sim)
cd app && npm test                    # node:test, incl. targets math
cd app && npx expo-doctor             # dependency/config health
cd app && npx expo export --platform ios   # native bundle must succeed
./scripts/regression-greps.sh         # must print nothing and exit 0
```

## Hard rules
- **Migrations:** I (the owner) run them manually in the Supabase SQL Editor.
  Never run them. Always add the file to `supabase/migrations/` AND paste the
  full SQL in chat.
- **Every Supabase write checks `error`** (`const { error } = await …;
  if (error) …`). No fire-and-forget writes.
- **No setState during render.** Derive values, or set in effects/handlers.
- **No bare `AbortSignal.timeout`** — not available everywhere in RN; use
  AbortController + setTimeout (pattern in `app/lib/units.js`).
- **`accessibilityValue` numbers are integers** (`Math.round` min/max/now).
- **Skia does not run on web.** Test visual work on the iOS simulator or the
  owner's phone, never on web.
- **Never merge to `main`** without explicit OK. Work on feature branches.
- **Kitchen-theme tokens only** — no hard-coded hex, font names or spacing
  outside `app/theme/`. Macro colors are dots/bars/rings only, never text.
- **Spectacle only at key moments.** Core daily actions stay ≤2 taps.

## Definition of done
All four pass: `expo-doctor` clean · iOS `expo export` succeeds · `npm test`
green · `scripts/regression-greps.sh` empty. Then update `PLAN.md`.

## Workflow
- Show each change before making it; keep responses short.
- Update `PLAN.md` (Goal / Completed / In progress / Next) after every
  finished task and before any `/clear`.
- Hero moments go in order; don't start the next until the previous passes
  on device.

## Session cheat sheet
1. `/clear` between unrelated tasks (update PLAN.md first); `/compact` mid-task above ~60% context.
2. Opus: design, mockups, hard bugs, planning · Sonnet: routine edits, greps, docs · Haiku: quick lookups.
3. Effort: high for redesign + tricky bugs, medium default, low for mechanical edits.
4. Resume: `claude --continue` (last) or `claude --resume` (pick); fresh sessions read CLAUDE.md + PLAN.md.
5. Before /clear: "update PLAN.md" · after: "read PLAN.md and continue".
6. Full test / expo-doctor output (bypass the failures-only hook): prefix the command with `FULL=1`.

# Compact instructions
When compacting, keep: the current task and its step, decisions made (and
by whom), file paths changed this session, failing tests/checks with their
error lines, and open questions awaiting the owner. Drop tool output,
exploration dead-ends and already-resolved discussion.
