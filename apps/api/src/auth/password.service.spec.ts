import { PasswordService } from './password.service';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes and verifies a matching password', async () => {
    const hash = await service.hash('correct-horse-battery');
    expect(hash).toMatch(/^scrypt\$/);
    await expect(service.verify('correct-horse-battery', hash)).resolves.toBe(
      true,
    );
  });

  it('rejects a wrong password', async () => {
    const hash = await service.hash('password-one');
    await expect(service.verify('password-two', hash)).resolves.toBe(false);
  });

  it('rejects a malformed stored value', async () => {
    await expect(service.verify('anything', 'not-a-hash')).resolves.toBe(false);
  });

  it('uses a distinct salt for each hash', async () => {
    const a = await service.hash('same-password');
    const b = await service.hash('same-password');
    expect(a).not.toBe(b);
    await expect(service.verify('same-password', a)).resolves.toBe(true);
    await expect(service.verify('same-password', b)).resolves.toBe(true);
  });
});
