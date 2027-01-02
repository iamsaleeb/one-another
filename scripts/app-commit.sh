#!/usr/bin/env bash
# Prints the last commit that changed the Android app itself. The app opens the
# website, so most commits don't: only its native code, its settings, the files
# bundled with it, its plugins and how it is built count.
set -euo pipefail
cd "$(dirname "$0")/.."

FILES=$(git log -1 --format=%H -- android capacitor.config.ts public \
  scripts/set-offline-retry-url.mjs scripts/app-commit.sh \
  .github/workflows/build-android.yml)
# The lines of the lock file that name a plugin's download, so its version
PLUGINS=$(git log -1 --format=%H -G'@capacitor/[a-z-]+/-/' -- package-lock.json)

# The later of the two
if git merge-base --is-ancestor "$FILES" "$PLUGINS"; then
  echo "$PLUGINS"
else
  echo "$FILES"
fi
