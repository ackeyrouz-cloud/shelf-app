#!/usr/bin/env bash
# Screenshot + short video of one screen on an iPhone 13 simulator.
# Usage: scripts/snap.sh <profile|shelf|recipes|training|settings|week-plan> [before|after|baseline]
# Needs: full Xcode, a dev build installed, Metro running, dev deep links.
set -euo pipefail
screen=${1:?usage: snap.sh <screen> [before|after|baseline]}
label=${2:-after}
secs=${VIDEO_SECONDS:-6}
name="iPhone 13"
cd "$(dirname "$0")/.."
xcrun simctl help >/dev/null 2>&1 || { echo "Xcode not ready: sudo xcode-select -s /Applications/Xcode.app" >&2; exit 1; }
udid=$(xcrun simctl list devices available -j | jq -r --arg n "$name" '[.devices[][] | select(.name == $n)][0].udid // empty')
[[ -n "$udid" ]] || udid=$(xcrun simctl create "$name" com.apple.CoreSimulator.SimDeviceType.iPhone-13)
xcrun simctl bootstatus "$udid" -b >/dev/null
open -a Simulator
bundle=$(jq -r '.expo.ios.bundleIdentifier' app/app.json)
xcrun simctl get_app_container "$udid" "$bundle" >/dev/null 2>&1 ||
  { echo "App not installed: cd app && npx expo run:ios --device \"$name\"" >&2; exit 1; }
if [[ "$label" == baseline ]]; then dir=docs/snapshots/baseline; else dir="docs/snapshots/$(date +%F)"; fi
mkdir -p "$dir"
xcrun simctl io "$udid" recordVideo --codec=h264 --force "$dir/$screen-$label.mp4" &
rec=$!
trap 'kill -INT "$rec" 2>/dev/null || true' EXIT
sleep 1
xcrun simctl openurl "$udid" "shelf://dev/$screen"
sleep "$secs"
xcrun simctl io "$udid" screenshot "$dir/$screen-$label.png"
kill -INT "$rec"; wait "$rec" || true
trap - EXIT
echo "$dir/$screen-$label.png"
