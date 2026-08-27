#!/usr/bin/env node
/**
 * BrowserLockdown — native device-readiness agent (scaffold).
 *
 * Detects the monitor count and removable-storage devices on this machine and
 * reports them to the platform's pre-exam readiness endpoint, which enforces
 * the exam's `deviceCheckRequired` policy. This is the client half of the
 * multi-monitor / thumb-drive checks; the server half (policy + gate) is
 * already implemented.
 *
 * Run with Node 20+ (no dependencies):
 *   node desktop/readiness-agent.mjs \
 *     --email student@hau.edu.ph --password '***' \
 *     --exam <examId> [--api http://localhost:3002]
 *
 * `--check-only` prints the detection result without reporting.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import process from 'node:process';

const execFileAsync = promisify(execFile);

function run(cmd, args) {
  return execFileAsync(cmd, args, { timeout: 10_000 });
}

// ---------------------------------------------------------------------------
// Detection (OS-level; honest "reliable: false" when we cannot determine it)
// ---------------------------------------------------------------------------

async function detectMonitors() {
  if (process.platform === 'darwin') {
    try {
      const { stdout } = await run('system_profiler', ['SPDisplaysDataType', '-json']);
      const data = JSON.parse(stdout);
      const displays = data?.SPDisplaysDataType ?? [];
      return { count: displays.length, reliable: true };
    } catch {
      return { count: null, reliable: false };
    }
  }
  if (process.platform === 'win32') {
    try {
      const { stdout } = await run('powershell', [
        '-NoProfile',
        '-Command',
        '[System.Windows.Forms.Screen]::AllScreens.Count',
      ]);
      const count = Number.parseInt(stdout.trim(), 10);
      if (Number.isInteger(count)) {
        return { count, reliable: true };
      }
    } catch {
      /* fall through */
    }
  }
  if (process.platform === 'linux') {
    try {
      const { stdout } = await run('xrandr', ['--listactivemonitors']);
      const match = stdout.match(/Monitors:\s*(\d+)/);
      if (match) {
        return { count: Number.parseInt(match[1], 10), reliable: true };
      }
    } catch {
      /* fall through */
    }
  }
  return { count: null, reliable: false };
}

async function detectRemovableStorage() {
  let devices = [];
  let reliable = false;
  if (process.platform === 'darwin') {
    try {
      const { stdout } = await run('diskutil', ['list', 'external', 'physical']);
      reliable = true;
      devices = [...new Set([...stdout.matchAll(/\/dev\/disk\d+/g)].map((m) => m[0]))];
    } catch {
      /* stays unreliable */
    }
  } else if (process.platform === 'win32') {
    try {
      const { stdout } = await run('powershell', [
        '-NoProfile',
        '-Command',
        "Get-CimInstance Win32_LogicalDisk | Where-Object { $_.DriveType -eq 2 } | Select-Object -ExpandProperty DeviceID",
      ]);
      reliable = true;
      devices = stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    } catch {
      /* stays unreliable */
    }
  } else if (process.platform === 'linux') {
    try {
      const { stdout } = await run('lsblk', ['-o', 'NAME,RM', '-n']);
      reliable = true;
      devices = stdout
        .split('\n')
        .map((line) => line.trim().split(/\s+/))
        .filter((parts) => parts[1] === '1')
        .map((parts) => parts[0]);
    } catch {
      /* stays unreliable */
    }
  }
  return { detected: devices.length > 0, devices, reliable };
}

// ---------------------------------------------------------------------------
// HTTP (manual cookie jar; reuses the platform's cookie/CSRF auth)
// ---------------------------------------------------------------------------

const jar = new Map();

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

function readCookie(name) {
  return jar.get(name) ?? '';
}

function storeCookies(response) {
  const setCookies = response.headers.getSetCookie?.() ?? [];
  for (const cookie of setCookies) {
    const [pair] = cookie.split(';');
    const eq = pair.indexOf('=');
    if (eq > 0) {
      jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
    }
  }
}

async function request(api, path, { method = 'GET', body, csrf } = {}) {
  const headers = {};
  const cookie = cookieHeader();
  if (cookie) {
    headers.Cookie = cookie;
  }
  if (csrf) {
    headers['x-csrf-token'] = csrf;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch(`${api}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  storeCookies(response);
  return response;
}

async function login(api, email, password) {
  const csrfRes = await request(api, '/api/auth/csrf');
  if (!csrfRes.ok) {
    throw new Error(`Could not reach ${api} (${csrfRes.status})`);
  }
  const csrf = readCookie('xsrf-token');
  const loginRes = await request(api, '/api/auth/login', {
    method: 'POST',
    body: { email, password },
    csrf,
  });
  if (!loginRes.ok) {
    const data = await loginRes.json().catch(() => ({}));
    throw new Error(data.message ?? `Login failed (${loginRes.status})`);
  }
  return readCookie('xsrf-token');
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('browserlockdown://')) {
      // Custom-protocol launch: browserlockdown://check?token=…&exam=…&api=…
      const url = new URL(arg);
      args.token = url.searchParams.get('token');
      args.exam = url.searchParams.get('exam');
      args.api = url.searchParams.get('api') ?? 'http://localhost:3002';
    } else if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const value = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : 'true';
      args[key] = value;
      if (value !== 'true') i += 1;
    }
  }
  return args;
}

async function report(api, { token, exam, email, password }, monitors, storage) {
  if (token && exam) {
    // Token-authenticated path (from the web "Check device" button).
    return request(api, '/api/session/readiness', {
      method: 'POST',
      body: {
        token,
        monitorCount: monitors.count,
        removableStorageDetected: storage.detected,
      },
    });
  }
  // Session/cookie path (email + password).
  const csrf = await login(api, email, password);
  return request(api, `/api/exams/${exam}/readiness`, {
    method: 'POST',
    body: {
      monitorCount: monitors.count,
      removableStorageDetected: storage.detected,
    },
    csrf,
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const api = (args.api ?? 'http://localhost:3002').replace(/\/+$/, '');

  const monitors = await detectMonitors();
  const storage = await detectRemovableStorage();

  console.log('Device check:');
  console.log(`  monitors: ${monitors.reliable ? monitors.count : 'unknown'}`);
  console.log(
    `  removable storage: ${storage.reliable ? (storage.detected ? `DETECTED (${storage.devices.join(', ')})` : 'none') : 'unknown'}`,
  );

  if (!monitors.reliable || !storage.reliable) {
    console.error('\nCould not reliably detect one or more device properties.');
    console.error('Refusing to report a possibly-false result. Nothing was submitted.');
    process.exit(2);
  }

  if (args['check-only']) {
    return;
  }

  const hasToken = Boolean(args.token && args.exam && args.exam !== 'true');
  const hasLogin = Boolean(args.email && args.password && args.exam && args.exam !== 'true');
  if (!hasToken && !hasLogin) {
    console.error('\nUsage:');
    console.error('  node desktop/readiness-agent.mjs --email <email> --password <pass> --exam <examId> [--api URL]');
    console.error('  node desktop/readiness-agent.mjs --token <token> --exam <examId> [--api URL]');
    console.error('  node desktop/readiness-agent.mjs browserlockdown://check?token=…&exam=…&api=…');
    process.exit(2);
  }

  console.log(`\nReporting to ${api} for exam ${args.exam}…`);
  const res = await report(api, args, monitors, storage);

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`\nReadiness report failed (${res.status}): ${data.message ?? 'unknown error'}`);
    process.exit(1);
  }

  console.log(`\nVerdict: ${data.compliant ? 'COMPLIANT — exam may proceed.' : 'NOT COMPLIANT — exam will be blocked.'}`);
  for (const issue of data.issues ?? []) {
    console.log(`  - [${issue.code}] ${issue.message}`);
  }
}

main().catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exit(1);
});
