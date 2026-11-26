#!/usr/bin/env bash
# PostToolUse(Edit|Write): format, then lint, the app file that was just edited.
input=$(cat)
file=$(jq -r '.tool_input.file_path // ""' <<<"$input")
app="$CLAUDE_PROJECT_DIR/app"
case "$file" in
  "$app"/node_modules/*) exit 0 ;;
  "$app"/*.js | "$app"/*.jsx | "$app"/*.ts | "$app"/*.tsx) ;;
  *) exit 0 ;;
esac
cd "$app" || exit 0
[[ -f "$file" && -x node_modules/.bin/eslint && -x node_modules/.bin/prettier ]] || exit 0
node_modules/.bin/prettier --write --log-level warn "$file" >&2 || exit 2
out=$(node_modules/.bin/eslint --quiet "$file" 2>&1) || { head -40 <<<"$out" >&2; exit 2; }
exit 0
