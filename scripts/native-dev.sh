#!/usr/bin/env bash
# Build BOTH native apps from the current branch (normally dev) for testing on this Mac. Nothing is signed for the stores,
# uploaded, committed or pushed, and no version number changes. For store builds use scripts/native-release.sh.
#
#   iOS:     Debug build, installed and opened on the iPhone simulator (default "iPhone 17").
#   Android: debug APK, installed and opened on a running emulator or plugged-in phone if there is one.
#
# The app's API points at https://dev.buddget.app, so it talks to the dev server's code. .env.local is only read, never
# changed: the value is passed to the build for this run.
#
# Usage: bash scripts/native-dev.sh [--ios-only | --android-only] [--device "iPhone 17"] [--api https://dev.buddget.app]
#   or:  npm run native:dev -- [same options]
#
# Needs on this Mac: Xcode with an iOS simulator runtime, a complete .env.local (see .env.example) and the two Firebase
# files. Android also needs a JDK 21 (~/Library/Java) and the Android SDK (~/Library/Android/sdk).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

API="https://dev.buddget.app"
DEVICE="iPhone 17"
DO_IOS=1
DO_ANDROID=1
APP_ID="app.buddget"

while [ $# -gt 0 ]; do
  case "$1" in
    --ios-only) DO_ANDROID=0 ;;
    --android-only) DO_IOS=0 ;;
    --device) DEVICE="${2:?--device needs a simulator name}"; shift ;;
    --api) API="${2:?--api needs a URL}"; shift ;;
    -h|--help) sed -n 2,16p "$0"; exit 0 ;;
    *) echo "Unknown option: $1 (see --help)" >&2; exit 2 ;;
  esac
  shift
done
case "$API" in https://*) ;; *) echo "--api must be an https:// address." >&2; exit 2 ;; esac
API="${API%/}"

[ -f .env.local ] || { echo ".env.local is missing (see .env.example)." >&2; exit 1; }

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
echo "== Building $BRANCH at $(git rev-parse --short HEAD) against $API"
[ "$BRANCH" = "dev" ] || echo "Note: you are on '$BRANCH', not dev."
[ -z "$(git status --porcelain)" ] || echo "Note: you have uncommitted changes; they are included in this build."

WORK="$(mktemp -d "${TMPDIR:-/tmp}/buddget-dev.XXXXXX")"   # build products and logs
cleanup() {
  local rc=$?
  if [ "$rc" -eq 0 ]; then rm -rf "$WORK"; else echo "Build logs kept in $WORK" >&2; fi
  return "$rc"
}
trap cleanup EXIT

# A build that ran out of memory can leave a running `next build` and a half-written .next behind, which makes the next
# try fail within seconds. Stop this repo's leftover build and start clean.
pkill -f "$ROOT/node_modules/.*next build" 2>/dev/null && echo "Stopped a leftover next build." || true
rm -rf .next

# The web build needs more memory than Node's default. Use 6 GB, or 3/4 of this Mac's memory if that is less.
# A NODE_OPTIONS you set yourself wins.
if [ -z "${NODE_OPTIONS:-}" ]; then
  MEM_MB=$(( $(sysctl -n hw.memsize 2>/dev/null || echo 8589934592) / 1048576 ))
  HEAP=$(( MEM_MB * 3 / 4 ))
  [ "$HEAP" -gt 6144 ] && HEAP=6144
  export NODE_OPTIONS="--max-old-space-size=$HEAP"
fi
echo "== Node memory: $NODE_OPTIONS"

# Values already in the environment win over .env.local (scripts/native-env.mjs and Next both read it that way).
export NEXT_PUBLIC_API_BASE_URL="$API"

echo "== Web bundle into both shells"
npm run cap:build

if [ "$DO_IOS" = 1 ]; then
  echo "== iOS: Debug build for the \"$DEVICE\" simulator"
  UDID="$(xcrun simctl list devices available | grep -F "    $DEVICE (" | head -1 | grep -oE '[0-9A-F]{8}-([0-9A-F]{4}-){3}[0-9A-F]{12}' || true)"
  [ -n "$UDID" ] || { echo "No available simulator named \"$DEVICE\". Pick one from: xcrun simctl list devices available" >&2; exit 1; }
  (cd ios/App && xcodebuild -scheme App -configuration Debug -destination "platform=iOS Simulator,id=$UDID" \
    -derivedDataPath "$WORK/ios" build) > "$WORK/ios-build.log" 2>&1 \
    || { tail -30 "$WORK/ios-build.log"; echo "iOS build failed (log: $WORK/ios-build.log)" >&2; exit 1; }
  APP="$(ls -d "$WORK"/ios/Build/Products/Debug-iphonesimulator/*.app | head -1)"
  xcrun simctl boot "$UDID" 2>/dev/null || true
  open -a Simulator --args -CurrentDeviceUDID "$UDID" || true
  xcrun simctl bootstatus "$UDID" -b >/dev/null
  xcrun simctl install "$UDID" "$APP"
  xcrun simctl launch "$UDID" "$APP_ID" >/dev/null
  echo "iOS: installed and opened on $DEVICE."
fi

if [ "$DO_ANDROID" = 1 ]; then
  echo "== Android: debug APK"
  export JAVA_HOME="${JAVA_HOME:-$(ls -d "$HOME"/Library/Java/jdk-21*/Contents/Home 2>/dev/null | head -1)}"
  export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
  [ -x "$JAVA_HOME/bin/java" ] || { echo "No JDK 21 found (looked in ~/Library/Java). Use --ios-only to skip Android." >&2; exit 1; }
  [ -d "$ANDROID_HOME/platforms" ] || { echo "No Android SDK at $ANDROID_HOME. Use --ios-only to skip Android." >&2; exit 1; }
  (cd android && ./gradlew assembleDebug --no-daemon) > "$WORK/android-build.log" 2>&1 \
    || { tail -40 "$WORK/android-build.log"; echo "Android build failed (log: $WORK/android-build.log)" >&2; exit 1; }
  APK="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
  ADB="$ANDROID_HOME/platform-tools/adb"
  if [ -x "$ADB" ] && "$ADB" devices | grep -qE $'\tdevice$'; then
    "$ADB" install -r "$APK" >/dev/null
    "$ADB" shell monkey -p "$APP_ID" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 || true
    echo "Android: installed and opened on $("$ADB" devices | grep -E $'\tdevice$' | head -1 | cut -f1)."
  else
    echo "Android: no emulator or phone connected. The APK is at $APK"
  fi
fi

echo
echo "Done: $BRANCH at $(git rev-parse --short HEAD), API $API. Nothing was uploaded, committed or pushed."
