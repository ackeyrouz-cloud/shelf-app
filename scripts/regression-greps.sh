#!/usr/bin/env bash
# Shelf regression checks (CLAUDE.md "Definition of done").
# Prints nothing and exits 0 when clean.
#   abort-timeout    bare AbortSignal.timeout
#   a11y-int         non-integer accessibilityValue min/max/now
#   missing-import   JSX component used but not imported/declared
#   setstate-render  useState setter called in a component's render body
#   skia-path        method chained on Skia.Path.Make() (immutable in Skia 2.x)
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/regression-check.mjs
