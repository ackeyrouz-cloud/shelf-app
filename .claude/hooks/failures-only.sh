#!/usr/bin/env bash
# PreToolUse(Bash): when the command is exactly the test suite or expo-doctor
# (optionally prefixed by `cd app && `), rewrite it so only failures + the
# summary come back. Prefix FULL=1 to opt out. Anything else passes through.
input=$(cat)
cmd=$(jq -r '.tool_input.command // ""' <<<"$input")
core=${cmd#cd app && }
# Reject any shell metacharacters or newlines in the part we auto-approve.
[[ "$core" == *[\;\&\|\`\$\(\)\<\>]* || "$core" == *$'\n'* ]] && exit 0
[[ "$core" =~ ^(npm (run )?test|npx expo-doctor)( [A-Za-z0-9_./=:-]+)*$ ]] || exit 0
filter='grep -E -i "(^not ok|✖|✗|fail|error|warn|^(#|ℹ) (tests|pass|fail)|checks? (passed|failed)|no issues)" | grep -v -E "ExperimentalWarning|MODULE_TYPELESS|trace-warnings|eliminate this warning" | head -80'
wrapped="{ $cmd ; } 2>&1 | $filter; exit \${PIPESTATUS[0]}"
jq -n --arg c "$wrapped" '{hookSpecificOutput:{hookEventName:"PreToolUse",
  permissionDecision:"allow", permissionDecisionReason:"failures-only filter (exact test/doctor command)",
  updatedInput:{command:$c}}}'
