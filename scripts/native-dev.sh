#!/usr/bin/env bash
# Build BOTH native apps from the current branch (normally dev) for testing on this Mac. By default nothing is signed for the
# stores, uploaded, committed or pushed, and no version number changes. For store builds use scripts/native-release.sh.
#
#   iOS:     Debug build, installed and opened on the iPhone simulator (default "iPhone 17").
#   Android: debug APK, installed and opened on a running emulator or plugged-in phone if there is one.
#
# The app's API points at https://dev.buddget.app, so it talks to the dev server's code. .env.local is only read, never
# changed: the value is passed to the build for this run. Crash reports from these builds are tagged "dev", so they stay
# out of the production crash data.
#
# --testflight also sends an iOS build to TestFlight for INTERNAL testers only (the build is marked internal-only, so it
# can never go to external testers or the App Store). Main stays for production via native-release.sh. Its build number
# is the last store build plus a time stamp (162 -> 162.2612120107), so it always sorts after that store build and before
# the next one, and nothing in the repo changes. Needs a clean tree that is pushed, and sentry-cli for the dSYMs.
# Android is never uploaded by this script.
#
# Usage: bash scripts/native-dev.sh [--ios-only | --android-only] [--device "iPhone 17"] [--api https://dev.buddget.app]
#                                   [--testflight]
#   or:  npm run native:dev -- [same options]
# Node gets 4 GB for the web build; BUDDGET_NODE_HEAP=<MB> changes that (e.g. BUDDGET_NODE_HEAP=3072 npm run native:dev).
# Quit Xcode, Simulator and other heavy apps first on an 8 GB Mac.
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
TESTFLIGHT=0
TEAM=9PK34RL9DN

while [ $# -gt 0 ]; do
  case "$1" in
    --ios-only) DO_ANDROID=0 ;;
    --android-only) DO_IOS=0 ;;
    --device) DEVICE="${2:?--device needs a simulator name}"; shift ;;
    --api) API="${2:?--api needs a URL}"; shift ;;
    --testflight) TESTFLIGHT=1 ;;
    -h|--help) sed -n 2,23p "$0"; exit 0 ;;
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

if [ "$TESTFLIGHT" = 1 ]; then
  [ "$DO_IOS" = 1 ] || { echo "--testflight needs the iOS build (drop --android-only)." >&2; exit 2; }
  [ "$BRANCH" != "main" ] || { echo "main goes to the stores with scripts/native-release.sh, not this script." >&2; exit 1; }
  # A tester build must be what is on GitHub, so a report from it can be traced to a commit.
  [ -z "$(git status --porcelain)" ] || { echo "--testflight needs a clean tree: commit or stash first." >&2; exit 1; }
  git fetch -q origin "$BRANCH"
  git merge-base --is-ancestor HEAD "origin/$BRANCH" || { echo "Push $BRANCH first: origin/$BRANCH does not contain HEAD ($(git rev-parse --short HEAD))." >&2; exit 1; }
  SENTRY_DSN="$(grep -E '^NEXT_PUBLIC_SENTRY_DSN=' .env.local | tail -1 | cut -d= -f2- | tr -d "\"'")"
  command -v sentry-cli >/dev/null || { echo "sentry-cli is missing (brew install getsentry/tools/sentry-cli)." >&2; exit 1; }
  PBX=ios/App/App.xcodeproj/project.pbxproj
  IOS_CUR=$(grep -m1 -oE "CURRENT_PROJECT_VERSION = [0-9]+;" "$PBX" | grep -oE "[0-9]+")
  TF_BUILD="${IOS_CUR}.$(date -u +%y%m%d%H%M)"
  echo "== TestFlight (internal testers only) build $TF_BUILD"
fi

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

# The web build needs more memory than Node's default (about 2 GB runs out). 4 GB is enough and is what works on an
# 8 GB MacBook Air; 6 GB froze and restarted that Mac (Dec 12). Change it with BUDDGET_NODE_HEAP=<MB>.
# A NODE_OPTIONS you set yourself wins over both.
if [ -z "${NODE_OPTIONS:-}" ]; then
  HEAP="${BUDDGET_NODE_HEAP:-4096}"
  case "$HEAP" in ''|*[!0-9]*) echo "BUDDGET_NODE_HEAP must be a number of MB, got '$HEAP'" >&2; exit 1 ;; esac
  export NODE_OPTIONS="--max-old-space-size=$HEAP"
fi
echo "== Node memory: $NODE_OPTIONS"

# Values already in the environment win over .env.local (scripts/native-env.mjs and Next both read it that way).
export NEXT_PUBLIC_API_BASE_URL="$API"
export NEXT_PUBLIC_SENTRY_ENVIRONMENT=dev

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

if [ "$TESTFLIGHT" = 1 ]; then
  echo "== iOS archive for TestFlight (build $TF_BUILD)"
  (cd ios/App && xcodebuild -scheme App -configuration Release -destination "generic/platform=iOS" \
    -archivePath "$WORK/App.xcarchive" -allowProvisioningUpdates \
    CODE_SIGN_STYLE=Automatic DEVELOPMENT_TEAM="$TEAM" CURRENT_PROJECT_VERSION="$TF_BUILD" \
    SENTRY_DSN="$SENTRY_DSN" SENTRY_ENVIRONMENT=dev archive) > "$WORK/ios-archive.log" 2>&1 \
    || { tail -30 "$WORK/ios-archive.log"; echo "iOS archive failed (log: $WORK/ios-archive.log)" >&2; exit 1; }
  # Symbols, so a crash in this build is readable in Sentry. A failed upload is reported but does not stop a tester build.
  sentry-cli debug-files upload --include-sources "$WORK/App.xcarchive/dSYMs" > "$WORK/dsym.log" 2>&1 \
    || echo "WARNING: dSYM upload to Sentry failed (log: $WORK/dsym.log); native stacks from this build will be unreadable." >&2
  # Same export as the store build, plus Apple's internal-only flag: the build can never reach external testers or review.
  cp ios/App/ExportOptions.plist "$WORK/ExportOptions.plist"
  /usr/libexec/PlistBuddy -c "Add :testFlightInternalTestingOnly bool true" "$WORK/ExportOptions.plist"
  (cd ios/App && xcodebuild -exportArchive -archivePath "$WORK/App.xcarchive" -exportPath "$WORK/export" \
    -exportOptionsPlist "$WORK/ExportOptions.plist" -allowProvisioningUpdates) > "$WORK/ios-export.log" 2>&1 \
    || { tail -30 "$WORK/ios-export.log"; echo "TestFlight upload failed (log: $WORK/ios-export.log)" >&2; exit 1; }
  echo "iOS: build $TF_BUILD uploaded to TestFlight for internal testers (processing takes a few minutes)."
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
if [ "$TESTFLIGHT" = 1 ]; then
  echo "Done: $BRANCH at $(git rev-parse --short HEAD), API $API. iOS build $TF_BUILD sent to TestFlight (internal only); nothing committed or pushed."
else
  echo "Done: $BRANCH at $(git rev-parse --short HEAD), API $API. Nothing was uploaded, committed or pushed."
fi
