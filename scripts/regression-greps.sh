#!/usr/bin/env bash
# Shelf regression checks (CLAUDE.md "Definition of done").
# Prints nothing and exits 0 when clean.
#   abort-timeout    bare AbortSignal.timeout
#   a11y-int         non-integer accessibilityValue min/max/now
#   missing-import   JSX component used but not imported/declared
#   setstate-render  useState setter called in a component's render body
#   skia-path        any Skia.Path.Make() call (immutable in Skia 2.x)
#   hard-color       a hex/rgb/hsl/named color outside app/theme/
#   icon-barrel      import from '@expo/vector-icons' (ships every icon font)
#   absolute-fill    StyleSheet.absoluteFillObject (removed in RN 0.88)
#   dev-hook         devHandle.* / __shelfDev outside a devHandle or __DEV__ guard
#   marker           [VERIFY SOURCE] / LINK PLACEHOLDER left in the app (RELEASE=1 or production EAS builds only)
set -euo pipefail
cd "$(dirname "$0")/.."
node scripts/regression-check.mjs
# Owner markers (unverified citations, placeholder links) only block a
# release: production EAS builds and RELEASE=1 fail on them; day-to-day runs don't.
if [[ "${RELEASE:-}" == "1" || "${EAS_BUILD_PROFILE:-}" == "production" ]]; then node scripts/check-markers.mjs; fi
