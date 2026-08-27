# Native readiness agent (scaffold)

The client half of the pre-exam device checks (multi-monitor + thumb-drive
detection). It runs on the student's machine, detects the device state, and
reports it to the platform's readiness endpoint, which enforces the exam's
`deviceCheckRequired` policy.

> The server half is already implemented: `POST /api/exams/:id/readiness` and
> the launch gate in `POST /api/exams/:id/launch`.

## Requirements

- Node 20+ (no npm dependencies).
- macOS, Windows, or Linux.

## Usage

First run a detection-only check:

```bash
node desktop/readiness-agent.mjs --check-only
```

Then report against a published exam:

```bash
node desktop/readiness-agent.mjs \
  --email student@hau.edu.ph \
  --password '…' \
  --exam <examId> \
  --api http://localhost:3002
```

`--api` defaults to `http://localhost:3002` (the web origin, which proxies
`/api/*` to the API). Use `WEB_URL`'s value if it differs.

### Token mode (used by the web "Check device" button)

The web app issues a one-time readiness token + a `browserlockdown://check`
URL. The agent accepts that URL directly:

```bash
node desktop/readiness-agent.mjs 'browserlockdown://check?token=…&exam=…&api=…'
```

No password is needed — the token authenticates the report (single-use,
5-minute expiry). You can also pass `--token <token> --exam <id> --api <url>`
explicitly.

## Register the `browserlockdown://` protocol

So the web button can launch the agent, map the scheme to this script.

**macOS — quick:** run `./desktop/register-protocol-macos.sh` (creates an AppleScript
app at `~/Applications/BrowserLockdownAgent.app` and registers the scheme).

**macOS (AppleScript app for testing):**

```bash
mkdir -p "$HOME/Applications/BrowserLockdownAgent.app/Contents/MacOS"
cat > "$HOME/Applications/BrowserLockdownAgent.app/Contents/Info.plist" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>edu.hau.browserlockdown.agent</string>
  <key>CFBundleName</key><string>BrowserLockdownAgent</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleURLTypes</key><array><dict>
    <key>CFBundleURLName</key><string>browserlockdown</string>
    <key>CFBundleURLSchemes</key><array><string>browserlockdown</string></array>
  </dict></array>
</dict></plist>
EOF
cat > "$HOME/Applications/BrowserLockdownAgent.app/Contents/MacOS/BrowserLockdownAgent" <<'EOF'
#!/bin/bash
exec node "/ABSOLUTE/PATH/TO/desktop/readiness-agent.mjs" "$1"
EOF
chmod +x "$HOME/Applications/BrowserLockdownAgent.app/Contents/MacOS/BrowserLockdownAgent"
open "$HOME/Applications/BrowserLockdownAgent.app"
```

Replace `/ABSOLUTE/PATH/TO` with the real path. The first `open` registers the
scheme with LaunchServices.

**Windows (.reg):** register a handler that runs
`node C:\path\to\readiness-agent.mjs "%1"`.

**Linux (.desktop):** a desktop entry with `Exec=node /path/to/readiness-agent.mjs %u`
and `MimeType=x-scheme-handler/browserlockdown;`.

> Production should replace this with a signed/notarized GUI (Electron/Tauri).

## How it works

1. Detects the monitor count (`system_profiler` on macOS,
   `[System.Windows.Forms.Screen]::AllScreens` on Windows, `xrandr` on Linux).
2. Detects removable storage (`diskutil list external physical` on macOS,
   `Win32_LogicalDisk DriveType=2` on Windows, `lsblk` on Linux).
3. Authenticates and POSTs `{ monitorCount, removableStorageDetected }`:
   - **token mode** (from the web button) → `POST /api/session/readiness` with a
     one-time token, or
   - **password mode** → signs in with email/password (cookie + CSRF) and calls
     `POST /api/exams/:id/readiness`.
4. Prints the server verdict (compliant / issues).

If a device property **cannot** be reliably detected, the agent refuses to
report a possibly-false result (exit code 2) rather than fabricate compliance.

## Roadmap

- Wrap in a signed GUI (Electron/Tauri) so students get a one-click check.
- Add webcam capture/upload (the monitoring half) once media retention/consent
  policy is defined.
