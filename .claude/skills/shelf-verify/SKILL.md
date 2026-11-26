---
name: shelf-verify
description: Run Shelf's full definition-of-done check. Use before saying any task is finished, committing a milestone or merging.
---
Run in order from the repo root; stop and fix at the first failure.
1. `cd app && npx eslint .`
2. `cd app && npx tsc --noEmit`
3. `cd app && npm test`
4. `./scripts/regression-greps.sh`
5. `cd app && npx expo-doctor`
6. `cd app && npx expo export --platform ios --output-dir /tmp/shelf-export`
7. Write `git diff` to a scratch file and run the `code-reviewer` agent on it.
8. UI changes only: `scripts/snap.sh <screen> before|after`, then run the
   `design-critic` agent on the shots. Without a simulator, say it was skipped.
9. Fix findings, re-run affected steps, update `PLAN.md`.

Report each step as pass, fail or skipped (with the reason).
