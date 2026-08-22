import { createHash } from 'node:crypto';
import { SebService } from './seb.service';

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

describe('SebService', () => {
  function makeService(enforce: boolean): SebService {
    return new SebService({
      config: { sebAllowVm: true, sebEnforceHeaders: enforce },
    } as never);
  }

  it('generates a plist with the start URL and browser exam key', () => {
    const service = makeService(false);
    const config = service.generateConfig(null, {
      startUrl: 'http://host/exam?token=t',
      quitUrl: 'http://host/exam/done',
      configKey: 'test-key',
    });

    expect(config).toContain('<plist version="1.0">');
    expect(config).toContain('<key>startURL</key><string>http://host/exam?token=t</string>');
    expect(config).toContain('<key>browserExamKey</key><string>test-key</string>');
    expect(config).toContain('<key>sendBrowserExamKey</key><true/>');
  });

  it('maps a restrictive policy to disabled controls', () => {
    const service = makeService(false);
    const policy = {
      restrictCopyPaste: true,
      restrictScreenCapture: true,
      authorizedExitBehavior: 'BLOCK',
    } as never;

    const config = service.generateConfig(policy, {
      startUrl: 'x',
      quitUrl: 'y',
      configKey: 'k',
    });

    expect(config).toContain('<key>enablePrintScreen</key><false/>');
    expect(config).toContain('<key>enableCtrlKey</key><false/>');
    expect(config).toContain('<key>allowQuit</key><false/>');
  });

  it('hashes the config key as SHA-256 hex', () => {
    const service = makeService(false);
    expect(service.hashConfigKey('abc')).toBe(sha256Hex('abc'));
  });

  it('verifies SEB headers only when enforcement is enabled', () => {
    const enabled = makeService(true);
    const disabled = makeService(false);
    const expected = enabled.hashConfigKey('k');

    expect(enabled.verifySebRequest({ headers: { 'x-safeexambrowser-configkeyhash': expected } } as never, expected)).toBe(true);
    expect(enabled.verifySebRequest({ headers: {} } as never, expected)).toBe(false);
    // Enforcement disabled → always allowed (dev/test browser mode).
    expect(disabled.verifySebRequest({ headers: {} } as never, expected)).toBe(true);
  });
});
