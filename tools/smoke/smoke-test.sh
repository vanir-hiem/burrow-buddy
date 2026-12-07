#!/usr/bin/env bash
# Runs the real app on Linux under xvfb with a throwaway home folder, opens the control panel, then
# screenshots it and lists page errors over the DevTools port (tools/smoke/cdp.js, Playwright).
#   tools/smoke/smoke-test.sh [tab]        e.g. tools/smoke/smoke-test.sh today
# Results: /tmp/bb-smoke/panel.png, buddy.png, run.log, and the app's bidoof-error.log.
# Windows-only checks (PowerShell, tasklist, DPAPI) fail quietly here; that's expected.
# Needs: xvfb-run, node, Playwright (preinstalled in cloud sessions), and node_modules (npm ci) in the repo.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
E=$(node -p "require('$ROOT/package.json').devDependencies.electron")
EL="${XDG_CACHE_HOME:-$HOME/.cache}/burrow-electron/linux-$E"
if [ ! -x "$EL/electron" ]; then
  mkdir -p "$EL" && curl -fsSL -o "$EL.zip" "https://github.com/electron/electron/releases/download/v$E/electron-v$E-linux-x64.zip" && unzip -qo "$EL.zip" -d "$EL" && rm -f "$EL.zip"
fi
[ -d "$ROOT/node_modules/discord.js" ] || ( cd "$ROOT" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund >/dev/null )
R=/tmp/bb-smoke; pkill -f "$EL/electron" 2>/dev/null || true; rm -rf "$R"; mkdir -p "$R/home"
rm -f "$ROOT/bidoof-error.log"
PORT=${PORT:-9222}
ARGS=(--no-sandbox --remote-debugging-port=$PORT --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader "$ROOT" --panel)
[ -n "${1:-}" ] && ARGS+=(--tab "$1")
( HOME="$R/home" timeout 120 xvfb-run -a -s "-screen 0 1920x1080x24" "$EL/electron" "${ARGS[@]}" > "$R/run.log" 2>&1 & )
sleep 14
NODE_PATH="$(npm root -g)" PORT=$PORT OUT="$R" node "$ROOT/tools/smoke/cdp.js" || true
pkill -f "$EL/electron" 2>/dev/null || true
if [ -s "$ROOT/bidoof-error.log" ]; then echo "--- bidoof-error.log"; tail -20 "$ROOT/bidoof-error.log"; else echo "bidoof-error.log: empty"; fi
