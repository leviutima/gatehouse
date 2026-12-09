import { FakeKeyEncryptor } from '../../../../shared/testing/fake-key-encryptor.js';
import { FakeSecretHasher } from '../../../../shared/testing/fake-secret-hasher.js';
import { FakeTransactionManager } from '../../../../shared/testing/fake-transaction-manager.js';
import { ManualClock } from '../../../../shared/testing/test-clock.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { LoginAttempts } from '../../../users/application/services/login-attempts.js';
import type { User } from '../../../users/domain/entities/user.entity.js';
import { InMemoryUserRepository } from '../../../users/testing/in-memory-user.repository.js';
import { totpCode, totpStep } from '../../domain/totp.js';
import { InMemoryRecoveryCodeRepository } from '../../testing/in-memory-recovery-code.repository.js';
import { SecondFactor } from './second-factor.js';

describe('SecondFactor', () => {
  const shop = aRealm({ name: 'shop', displayName: 'Shop' });
  const encryptor = new FakeKeyEncryptor();

  let users: InMemoryUserRepository;
  let recoveryCodes: InMemoryRecoveryCodeRepository;
  let clock: ManualClock;
  let secondFactor: SecondFactor;

  const ana = async (): Promise<User> =>
    (await users.findById(shop.id, 'user-1'))!;
  const codeFor = (encryptedSecret: string, offsetSteps = 0) =>
    totpCode(
      Buffer.from(encryptor.decrypt(encryptedSecret), 'base64url'),
      totpStep(clock.now()) + offsetSteps,
    );
  const enrolled = async () => {
    const secret = secondFactor.newEncryptedSecret();
    const codes = await secondFactor.enroll(
      shop,
      await ana(),
      secret,
      codeFor(secret),
    );
    clock.advance(30);
    return { secret, codes: codes! };
  };

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    recoveryCodes = new InMemoryRecoveryCodeRepository();
    clock = new ManualClock();
    secondFactor = new SecondFactor(
      users,
      recoveryCodes,
      new LoginAttempts(users, clock),
      encryptor,
      new FakeSecretHasher(),
      new FakeTransactionManager(),
      clock,
    );
    await users.create({
      realmId: shop.id,
      username: 'ana',
      email: 'ana@shop.example',
      emailVerified: false,
      passwordHash: 'hash',
    });
  });

  it('is required for users with an authenticator and in realms that require it', async () => {
    expect(secondFactor.isRequired(shop, await ana())).toBe(false);
    expect(
      secondFactor.isRequired(aRealm({ otpRequired: true }), await ana()),
    ).toBe(true);

    await enrolled();

    expect(secondFactor.isRequired(shop, await ana())).toBe(true);
  });

  it('describes a new secret for authenticator apps', async () => {
    const setup = secondFactor.setup(
      shop,
      await ana(),
      secondFactor.newEncryptedSecret(),
    );

    expect(setup.secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(setup.otpauthUri).toBe(
      `otpauth://totp/Shop:ana?secret=${setup.secret}&issuer=Shop&algorithm=SHA1&digits=6&period=30`,
    );
  });

  describe('enrollment', () => {
    it('saves the secret and gives ten recovery codes once the first code is right', async () => {
      const { secret, codes } = await enrolled();

      expect((await ana()).otpSecret).toBe(secret);
      expect(codes).toHaveLength(10);
      expect(new Set(codes).size).toBe(10);
      expect(
        recoveryCodes.codes.every((code) =>
          code.codeHash.startsWith('hashed:'),
        ),
      ).toBe(true);
    });

    it('saves nothing and counts a failure when the code is wrong', async () => {
      const secret = secondFactor.newEncryptedSecret();

      await expect(
        secondFactor.enroll(shop, await ana(), secret, '000000'),
      ).resolves.toBeNull();

      expect((await ana()).hasOtp).toBe(false);
      expect((await ana()).loginFailures).toBe(1);
    });

    it('does not accept the enrollment code again at sign-in', async () => {
      const secret = secondFactor.newEncryptedSecret();
      const code = codeFor(secret);
      await secondFactor.enroll(shop, await ana(), secret, code);

      await expect(secondFactor.verify(shop, await ana(), code)).resolves.toBe(
        false,
      );
    });
  });

  describe('verification', () => {
    it('accepts the current code, with spaces too', async () => {
      const { secret } = await enrolled();
      const code = codeFor(secret);

      await expect(
        secondFactor.verify(
          shop,
          await ana(),
          `${code.slice(0, 3)} ${code.slice(3)}`,
        ),
      ).resolves.toBe(true);
    });

    it('accepts a code from the step before, for clocks a bit behind', async () => {
      const { secret } = await enrolled();
      clock.advance(30);

      await expect(
        secondFactor.verify(shop, await ana(), codeFor(secret, -1)),
      ).resolves.toBe(true);
    });

    it('accepts each code only once', async () => {
      const { secret } = await enrolled();
      const code = codeFor(secret);
      await secondFactor.verify(shop, await ana(), code);

      await expect(secondFactor.verify(shop, await ana(), code)).resolves.toBe(
        false,
      );
    });

    it('accepts each recovery code once, typed in any case', async () => {
      const { codes } = await enrolled();

      await expect(
        secondFactor.verify(shop, await ana(), codes[0].toUpperCase()),
      ).resolves.toBe(true);
      await expect(
        secondFactor.verify(shop, await ana(), codes[0]),
      ).resolves.toBe(false);
      await expect(recoveryCodes.countUnused('user-1')).resolves.toBe(9);
    });

    it('counts wrong codes for the brute force protection and stops while locked', async () => {
      const { secret } = await enrolled();
      for (let attempt = 0; attempt < 5; attempt++) {
        await secondFactor.verify(shop, await ana(), '000000');
      }

      await expect(
        secondFactor.verify(shop, await ana(), codeFor(secret)),
      ).resolves.toBe(false);
      expect((await ana()).loginFailures).toBe(5);
    });
  });

  it('removes the authenticator and the recovery codes on reset', async () => {
    await enrolled();

    await secondFactor.reset(await ana());

    expect((await ana()).hasOtp).toBe(false);
    expect(recoveryCodes.codes).toHaveLength(0);
  });
});
