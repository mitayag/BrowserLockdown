import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { Request } from 'express';
import type { ExamPolicy } from '@prisma/client';
import { ConfigService } from '../config/config.service';

export interface SebConfigOptions {
  startUrl: string;
  quitUrl: string;
  configKey: string;
}

type PlistValue = string | boolean | number | string[];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function serializeValue(value: PlistValue): string {
  if (typeof value === 'string') {
    return `<string>${escapeXml(value)}</string>`;
  }
  if (typeof value === 'boolean') {
    return value ? '<true/>' : '<false/>';
  }
  if (typeof value === 'number') {
    return `<integer>${value}</integer>`;
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => `<string>${escapeXml(item)}</string>`).join('');
    return `<array>${items}</array>`;
  }
  return '';
}

function toPlist(entries: Record<string, PlistValue>): string {
  const body = Object.entries(entries)
    .map(([key, value]) => `<key>${key}</key>${serializeValue(value)}`)
    .join('');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    '<dict>',
    body,
    '</dict>',
    '</plist>',
  ].join('\n');
}

/**
 * Generates Safe Exam Browser (SEB) configuration files and verifies the
 * Browser Exam Key headers SEB sends with its requests.
 *
 * SEB is the lockdown engine (Phase 0 decision). We do NOT reimplement OS
 * lockdown here; we emit a SEB config whose keys map our exam policy onto the
 * client's enforced restrictions.
 *
 * NOTE: the lockdown-field mapping is a first-pass mapping and must be
 * validated against the installed SEB version during manual testing.
 */
@Injectable()
export class SebService {
  constructor(private readonly config: ConfigService) {}

  generateConfigKey(): string {
    return randomBytes(32).toString('base64url');
  }

  /** SHA-256 of a value, hex-encoded (SEB's ConfigKeyHash format). */
  hashConfigKey(key: string): string {
    return createHash('sha256').update(key).digest('hex');
  }

  /** One-way hash used to store launch tokens safely. */
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  generateConfig(policy: ExamPolicy | null, options: SebConfigOptions): string {
    const allowQuit = policy?.authorizedExitBehavior === 'ALLOW';
    const entries: Record<string, PlistValue> = {
      startURL: options.startUrl,
      quitURL: options.quitUrl,
      allowQuit,
      enableSebBrowser: true,
      allowPreferencesWindow: false,
      allowVirtualMachine: this.config.config.sebAllowVm,
      // Relax SEB's built-in display restriction. In VMs SEB often detects "0
      // displays" and refuses to start; the platform's own device-check agent
      // enforces the monitor limit, so SEB does not need to.
      allowDisplayMirroring: true,
      allowedDisplaysMaxNumber: 20,
      allowedDisplayBuiltin: 0,
      allowedDisplayExternal: 0,
      // Lockdown mapping (best-effort; validate against installed SEB).
      enablePrintScreen: !(policy?.restrictScreenCapture ?? false),
      allowDownUploads: false,
      enableCtrlKey: !(policy?.restrictCopyPaste ?? false),
      enableAltKey: !(policy?.restrictCopyPaste ?? false),
      // Kiosk mode + same-domain navigation restriction (SEB blocks leaving the
      // start URL domain by default), plus app switching is blocked in kiosk.
      showTaskBar: false,
      showMenuBar: false,
      showReloadButton: false,
      showTime: true,
      showInputLanguage: false,
      showKeyboardLayout: false,
      // Browser Exam Key — lets the server verify requests originate from SEB.
      browserExamKey: options.configKey,
      sendBrowserExamKey: true,
      // Clear session state on start/end for a clean exam environment.
      examSessionClearCookiesOnStart: true,
      examSessionClearCookiesOnEnd: true,
    };

    return toPlist(entries);
  }

  /**
   * Verifies the `X-SafeExamBrowser-ConfigKeyHash` header matches the expected
   * config-key hash. Returns true when enforcement is disabled (dev/test mode).
   */
  verifySebRequest(req: Request, expectedConfigKeyHash: string): boolean {
    if (!this.config.config.sebEnforceHeaders) {
      return true;
    }
    const header = req.headers['x-safeexambrowser-configkeyhash'];
    const value = Array.isArray(header) ? header[0] : header;
    if (typeof value !== 'string') {
      return false;
    }
    return value.toLowerCase() === expectedConfigKeyHash.toLowerCase();
  }
}
