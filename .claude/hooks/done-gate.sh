#!/usr/bin/env bash
# Stop hook: don't let a turn end as "done" while regression checks or tests
# fail. Runs only when app/ or scripts/ have uncommitted changes.
input=$(cat)
[[ "$(jq -r '.stop_hook_active // false' <<<"$input")" == "true" ]] && exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0
[[ -z "$(git status --porcelain -- app scripts)" ]] && exit 0
if ! out=$(./scripts/regression-greps.sh 2>&1); then
  { echo "Regression checks failed:"; head -40 <<<"$out"; } >&2
  exit 2
fi
if ! out=$(cd app && npm test 2>&1); then
  { echo "Tests failed:"; grep -E '^(not ok|✖|ℹ fail)|Error' <<<"$out" | head -40; } >&2
  exit 2
fi
exit 0
