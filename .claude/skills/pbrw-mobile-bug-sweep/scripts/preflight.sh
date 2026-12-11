#!/bin/bash
# Check the PBRW sweep environment. Reports only; never starts, builds or closes anything.
# usage: preflight.sh

IOS_BUNDLE="net.artsy.artsy"
ANDROID_PKG="net.artsy.app"
EVIDENCE="$HOME/Artsy/pbrw-evidence"
problems=0
ok() { echo "✅ $1"; }
warn() { echo "⚠️  $1"; }
bad() { echo "❌ $1"; problems=1; }

# Tools
for t in agent-device magick ffmpeg gh adb xcrun; do
  command -v "$t" >/dev/null || bad "missing tool: $t"
done

# Metro
if curl -s --max-time 2 http://localhost:8081/status | grep -q packager-status:running; then
  ok "Metro running on :8081"
else
  bad "Metro not running — ask the user to run 'yarn start' in their terminal"
fi

# iOS simulator
udid=$(xcrun simctl list devices booted 2>/dev/null | grep -oE '[0-9A-F-]{36}' | head -1)
if [ -z "$udid" ]; then
  bad "no booted iOS simulator. This skill needs BOTH an iOS simulator and an Android emulator running: boot one (open -a Simulator, or yarn ios)"
else
  name=$(xcrun simctl list devices booted | grep "$udid" | sed -E 's/^ *([^(]*[^ (]) *\(.*/\1/')
  if xcrun simctl get_app_container "$udid" "$IOS_BUNDLE" >/dev/null 2>&1; then
    ok "iOS simulator: $name ($udid), app installed"
  else
    bad "iOS simulator $name booted but $IOS_BUNDLE not installed (yarn ios)"
  fi
fi

# Android emulator
serial=$(adb devices 2>/dev/null | awk 'NR>1 && $2=="device"{print $1; exit}')
if [ -z "$serial" ]; then
  bad "no Android emulator connected. This skill needs BOTH an iOS simulator and an Android emulator running: start one from Android Studio Device Manager (or emulator -avd <name>), then yarn android:cached"
else
  if adb -s "$serial" shell pm list packages 2>/dev/null | grep -q "package:$ANDROID_PKG$"; then
    ok "Android: $serial, app installed"
  else
    bad "Android $serial connected but $ANDROID_PKG not installed (yarn android:cached)"
  fi
  ime=$(adb -s "$serial" shell settings get secure default_input_method 2>/dev/null | tr -d '\r')
  case "$ime" in
    *agentdevice*) warn "Android keyboard is agent-device's headless IME ($ime) — switch to LatinIME only for keyboard tickets" ;;
    *) ok "Android keyboard: $ime" ;;
  esac
fi

# agent-device sessions holding devices (a leftover one locks the simulator for everyone else)
sessions=$(agent-device session list 2>/dev/null)
if [ -n "$sessions" ]; then
  echo "$sessions" | python3 -c '
import json, sys, time, os, glob
try:
    data = json.load(sys.stdin)
except Exception:
    sys.exit(0)
for s in data.get("sessions", []):
    name, addr, plat = s.get("name"), s.get("address"), s.get("platform")
    state = s.get("sessionStateDir", "")
    files = glob.glob(os.path.join(state, "requests", "*")) if state else []
    last = max((os.path.getmtime(f) for f in files), default=s.get("createdAt", 0) / 1000)
    age_h = (time.time() - last) / 3600
    print(f"⚠️  agent-device session \"{name}\" ({plat}, address {addr}) last active {age_h:.1f}h ago — ask the user before closing: agent-device close --session \"{addr}\"")
'
fi

# Evidence folder
if mkdir -p "$EVIDENCE" 2>/dev/null && [ -w "$EVIDENCE" ]; then
  ok "evidence folder writable: $EVIDENCE"
else
  bad "can't write $EVIDENCE — ask the user to /add-dir it"
fi

# GitHub
gh auth status >/dev/null 2>&1 && ok "gh authenticated" || bad "gh not authenticated (gh auth login)"
ghv=$(gh --version | awk 'NR==1{print $3}')
[ "$(printf '%s\n' 2.99.0 "$ghv" | sort -V | head -1)" = 2.99.0 ] && ok "gh $ghv has --attach" || bad "gh $ghv is too old for --attach (brew upgrade gh, needs 2.99+)"

# Machine load: fixers and checks must not pile up on the laptop (yarn start's relay --watch is expected)
heavy=$(ps -Ao command | grep -E "jest|tsc|relay-compiler" | grep -v grep | grep -v -- "--watch" | grep -c "/eigen")
if [ "$heavy" -gt 0 ]; then
  warn "$heavy jest/tsc/relay processes already running — ask before starting more"
else
  ok "no jest/tsc running"
fi

# Main checkout state (fixers work here)
cd "$(git rev-parse --show-toplevel 2>/dev/null || echo .)"
branch=$(git branch --show-current 2>/dev/null)
dirty=$(git status --porcelain 2>/dev/null | grep -v '^?? .claude/' | wc -l | tr -d ' ')
[ "$dirty" = 0 ] && ok "main checkout clean (on $branch)" || warn "main checkout has $dirty uncommitted changes (on $branch) — fixers need a clean tree"

# Native changes on main since the installed builds (a JS reload won't pick them up)
git fetch -q origin main 2>/dev/null
native_since() { git log --oneline --since="$1" origin/main -- ios android 2>/dev/null | wc -l | tr -d ' '; }
if [ -n "$udid" ] && app=$(xcrun simctl get_app_container "$udid" "$IOS_BUNDLE" 2>/dev/null); then
  n=$(native_since "$(date -r "$(stat -f %m "$app")" '+%Y-%m-%d %H:%M:%S')")
  [ "$n" = 0 ] && ok "iOS build is newer than main's native changes" || warn "$n native commits on main since the iOS app was installed: offer yarn ios"
fi
if [ -n "$serial" ]; then
  t=$(adb -s "$serial" shell dumpsys package "$ANDROID_PKG" 2>/dev/null | grep -m1 lastUpdateTime | cut -d= -f2 | tr -d '\r')
  if [ -n "$t" ]; then
    n=$(native_since "$t")
    [ "$n" = 0 ] && ok "Android build is newer than main's native changes" || warn "$n native commits on main since the Android app was installed: offer yarn android"
  fi
fi

if [ -z "$udid" ] || [ -z "$serial" ]; then
  echo "🛑 STOP: the sweep needs BOTH an iOS simulator and an Android emulator running at the same time. Ask the user to start the missing one and re-run preflight. Don't continue without both."
fi
echo "Staging login: not checkable from here — take one downscaled screenshot per device."
exit $problems
