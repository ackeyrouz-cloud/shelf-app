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
  theme/             colors, gradients, fonts, common, motion — the ONLY
                     source of colors/fonts/spacing/springs
  navigation/        Root, MainTabs, MainStack, Onboarding navigators
server/              Express backend (`npm start`)
supabase/migrations/ SQL files — reference only, applied by hand (see rules)
docs/                design principles; snapshots/<date>/ and snapshots/baseline/
scripts/             regression-greps.sh, snap.sh (simulator screenshot + video)
.claude/             settings + hooks, agents/ (design-critic, code-reviewer),
                     skills/ (shelf-verify, shelf-design)
```

## Commands
```
cd app && npx expo start              # dev server (press i for iOS sim)
cd app && npm test                    # node:test, incl. targets math
cd app && npm run lint                # ESLint (expo config + react-hooks)
cd app && npm run typecheck           # tsc --noEmit
cd app && npx expo-doctor             # dependency/config health
cd app && npx expo export --platform ios   # native bundle must succeed
./scripts/regression-greps.sh         # must print nothing and exit 0
scripts/snap.sh profile after         # needs Xcode + dev build; shots to docs/snapshots/
```

Hooks run automatically: Prettier + ESLint after every edit to `app/`, and
regression checks + tests before a turn ends with uncommitted app changes.

## Hard rules
- **Migrations:** I (the owner) run them manually in the Supabase SQL Editor.
  Never run them. Always add the file to `supabase/migrations/` AND paste the
  full SQL in chat.
- Supabase CLI 3.6.0: always pass --remote. db push needs my approval every time; never auto-allow it.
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
Run the `shelf-verify` skill: lint, typecheck, tests, regression checks,
expo-doctor, iOS export, then the `code-reviewer` agent (and `design-critic`
with before/after snapshots for UI changes). Fix what they find, then update
`PLAN.md`.

## Workflow
- Show each change before making it; keep responses short.
- Update `PLAN.md` (Goal / Completed / In progress / Next) after every
  finished task and before any `/clear`.
- Hero moments go in order; don't start the next until the previous passes
  on device.
- Opus at high effort: design, hero moments, hard bugs. Sonnet: routine edits.
  Tell the owner when to switch (`/model`).
- Plan mode for anything touching more than 3 files.
- Before merging a major milestone, suggest `/code-review ultra` (the owner
  starts it; it's billed).
- Second opinion: for reviews, you may consult OpenAI Codex via the terminal
  with `codex exec` in READ-ONLY sandbox mode. Codex never edits files,
  commits, pushes, or touches Supabase or .env. Treat its output as
  suggestions: verify each against the code before acting, and tell me which
  you accepted or rejected. Command (from the repo root):
  `codex exec --sandbox read-only --ephemeral --color never -C . -o <scratchpad>/codex-<topic>.md "<prompt>"`.
  The sandbox blocks writes and network but not reads, so every prompt also
  says not to open `.env*` files.
- Neon second opinion: Gemini 4 Neon via Antigravity CLI (`agy`), same rules
  as Codex (read-only, never Supabase, verify every finding yourself and say
  which you accepted or rejected).
  - Main use: visual/design critique of screenshots and video frames.
  - Third reviewer only on big commits (migrations, new features).
  - Command (from the repo root; flags go before `-p`, prompt last):
    `agy --mode plan --sandbox --model gemini-4-neon-high -p "<prompt>" > <scratchpad>/neon-<topic>.md`.
    Use `gemini-4-neon-xhigh` only for big migrations or security-sensitive
    diffs. Headless mode auto-denies `write_file` and shell commands even
    without `GEMINI.md` (tested 2026-12-10). Never add agy allow-rules or
    `--dangerously-skip-permissions`. Its role lives in `GEMINI.md`.
  - Every prompt says: "Do NOT open any .env* file. Do not edit, create, or
    delete files. Do not run commands that change anything."

## Code
- New files are `.ts` / `.tsx`. Convert old `.js` only when planned.
- Converted so far: theme tokens, lib/targets, lib/trainingConstants,
  lib/trainingDay, all contexts.
- Motion values come from `app/theme/motion` (`SPRING`, `DURATION`, `STAGGER_MS`).
- Lint: React Compiler hook rules are warnings until existing cases are fixed.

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
