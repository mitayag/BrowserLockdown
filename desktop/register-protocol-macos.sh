#!/bin/bash
# Register the browserlockdown:// URL scheme with the readiness agent on macOS.
#
# The agent script is copied INSIDE the app bundle (a non-TCC-protected
# location) because a LaunchServices-launched app cannot read files under
# ~/Desktop, ~/Documents, or ~/Downloads.
set -euo pipefail

AGENT_DIR="$(cd "$(dirname "$0")" && pwd)"
AGENT_SOURCE="$AGENT_DIR/readiness-agent.mjs"
NODE="$(command -v node)"
APP_DIR="$HOME/Applications/BrowserLockdownAgent.app"
AGENT_IN_APP="$APP_DIR/Contents/Resources/readiness-agent.mjs"

if [[ -z "$NODE" ]]; then
  echo "Error: node not found in PATH." >&2
  exit 1
fi

APPLESCRIPT="$AGENT_DIR/handler.applescript"
cat > "$APPLESCRIPT" <<APPLESCRIPT_EOF
on open location theURL
    try
        set theResult to (do shell script "'$NODE' '$AGENT_IN_APP' " & quoted form of theURL)
        display dialog theResult with title "BrowserLockdown Device Check" buttons {"OK"} default button 1
    on error errMsg
        display dialog errMsg with title "BrowserLockdown Device Check" buttons {"OK"} default button 1 with icon stop
    end try
end open location
APPLESCRIPT_EOF

mkdir -p "$HOME/Applications"
osacompile -o "$APP_DIR" "$APPLESCRIPT"

# Copy the agent into the app bundle so it is readable at runtime.
mkdir -p "$APP_DIR/Contents/Resources"
cp "$AGENT_SOURCE" "$AGENT_IN_APP"

PLIST="$APP_DIR/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Delete :CFBundleURLTypes" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes array" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0 dict" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLName string browserlockdown" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string browserlockdown" "$PLIST"

# Force LaunchServices to re-register the scheme.
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP_DIR" 2>/dev/null || true

echo "Registered browserlockdown:// → $AGENT_IN_APP"
echo "The web 'Check device' button will now launch the agent."
