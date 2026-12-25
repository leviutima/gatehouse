import { base32Decode } from '../../../mfa/testing/base32-decode.js';
import { totpCode, totpStep } from '../../../mfa/domain/totp.js';
import { aRealm } from '../../../realms/testing/realm.fixture.js';
import { AccountLockedError } from '../../domain/errors/account-locked.error.js';
import { InvalidOtpCodeError } from '../../domain/errors/invalid-otp-code.error.js';
import { OtpAlreadyConfiguredError } from '../../domain/errors/otp-already-configured.error.js';
import { OtpNotConfiguredError } from '../../domain/errors/otp-not-configured.error.js';
import { OtpRequiredByRealmError } from '../../domain/errors/otp-required-by-realm.error.js';
import { OtpSetupExpiredError } from '../../domain/errors/otp-setup-expired.error.js';
import { WrongPasswordError } from '../../domain/errors/wrong-password.error.js';
import {
  AccountSetup,
  accountSetup,
  CURRENT_PASSWORD,
} from '../../testing/account-setup.js';
import { OTP_SETUP_LIFETIME_SECONDS } from '../services/otp-setup-tokens.js';
import { ConfirmOtpSetupUseCase } from './confirm-otp-setup.use-case.js';
import { RemoveOwnOtpUseCase } from './remove-own-otp.use-case.js';
import { RenewRecoveryCodesUseCase } from './renew-recovery-codes.use-case.js';
import { StartOtpSetupUseCase } from './start-otp-setup.use-case.js';

describe('Own two-step verification', () => {
  let setup: AccountSetup;
  let start: StartOtpSetupUseCase;
  let confirm: ConfirmOtpSetupUseCase;
  let remove: RemoveOwnOtpUseCase;
  let renew: RenewRecoveryCodesUseCase;

  async function prepare(realm = aRealm({ name: 'shop' })) {
    setup = await accountSetup(realm);
    start = new StartOtpSetupUseCase(
      setup.finder,
      setup.currentPassword,
      setup.secondFactor,
      setup.setupTokens,
    );
    confirm = new ConfirmOtpSetupUseCase(
      setup.finder,
      setup.secondFactor,
      setup.setupTokens,
      setup.attempts,
    );
    remove = new RemoveOwnOtpUseCase(
      setup.finder,
      setup.currentPassword,
      setup.secondFactor,
    );
    renew = new RenewRecoveryCodesUseCase(
      setup.finder,
      setup.currentPassword,
      setup.secondFactor,
    );
  }

  const codeFor = (secret: string) =>
    totpCode(base32Decode(secret), totpStep(setup.clock.now()));

  async function turnOn() {
    const { secret, setupToken } = await start.execute(
      setup.holder,
      CURRENT_PASSWORD,
    );
    return confirm.execute(setup.holder, { setupToken, code: codeFor(secret) });
  }

  beforeEach(() => prepare());

  it('changes nothing until the first code is confirmed', async () => {
    await start.execute(setup.holder, CURRENT_PASSWORD);

    expect((await setup.ana()).hasOtp).toBe(false);
  });

  it('turns on with a code of the app and hands out recovery codes', async () => {
    const recoveryCodes = await turnOn();

    expect((await setup.ana()).hasOtp).toBe(true);
    expect(new Set(recoveryCodes).size).toBeGreaterThan(1);
  });

  it('asks for the current password to turn it on or off', async () => {
    await expect(start.execute(setup.holder, 'wrong')).rejects.toBeInstanceOf(
      WrongPasswordError,
    );
    await turnOn();

    await expect(remove.execute(setup.holder, 'wrong')).rejects.toBeInstanceOf(
      WrongPasswordError,
    );
    expect((await setup.ana()).hasOtp).toBe(true);
  });

  it('refuses a wrong code and keeps the setup open', async () => {
    const { secret, setupToken } = await start.execute(
      setup.holder,
      CURRENT_PASSWORD,
    );

    await expect(
      confirm.execute(setup.holder, { setupToken, code: 'abcdef' }),
    ).rejects.toBeInstanceOf(InvalidOtpCodeError);
    await expect(
      confirm.execute(setup.holder, { setupToken, code: codeFor(secret) }),
    ).resolves.not.toHaveLength(0);
  });

  it('refuses codes while the account is locked', async () => {
    await prepare(
      aRealm({ name: 'shop', bruteForceProtected: true, maxLoginFailures: 1 }),
    );
    const { secret, setupToken } = await start.execute(
      setup.holder,
      CURRENT_PASSWORD,
    );
    await expect(
      confirm.execute(setup.holder, { setupToken, code: 'abcdef' }),
    ).rejects.toBeInstanceOf(InvalidOtpCodeError);

    await expect(
      confirm.execute(setup.holder, { setupToken, code: codeFor(secret) }),
    ).rejects.toBeInstanceOf(AccountLockedError);
  });

  it('refuses an expired, forged or foreign setup', async () => {
    const { secret, setupToken } = await start.execute(
      setup.holder,
      CURRENT_PASSWORD,
    );
    const bia = await setup.addUser('bia');

    await expect(
      confirm.execute(
        { ...setup.holder, userId: bia.id },
        { setupToken, code: codeFor(secret) },
      ),
    ).rejects.toBeInstanceOf(OtpSetupExpiredError);
    await expect(
      confirm.execute(setup.holder, {
        setupToken: 'forged',
        code: codeFor(secret),
      }),
    ).rejects.toBeInstanceOf(OtpSetupExpiredError);

    setup.clock.advance(OTP_SETUP_LIFETIME_SECONDS);
    await expect(
      confirm.execute(setup.holder, { setupToken, code: codeFor(secret) }),
    ).rejects.toBeInstanceOf(OtpSetupExpiredError);
  });

  it('never replaces an app that is already configured', async () => {
    const pending = await start.execute(setup.holder, CURRENT_PASSWORD);
    await turnOn();
    const { otpSecret } = await setup.ana();

    await expect(
      start.execute(setup.holder, CURRENT_PASSWORD),
    ).rejects.toBeInstanceOf(OtpAlreadyConfiguredError);
    await expect(
      confirm.execute(setup.holder, {
        setupToken: pending.setupToken,
        code: codeFor(pending.secret),
      }),
    ).rejects.toBeInstanceOf(OtpAlreadyConfiguredError);
    expect((await setup.ana()).otpSecret).toBe(otpSecret);
  });

  it('replaces the recovery codes and voids the previous ones', async () => {
    const previous = await turnOn();

    const renewed = await renew.execute(setup.holder, CURRENT_PASSWORD);

    expect(renewed).toHaveLength(previous.length);
    const works = async (code: string) =>
      setup.secondFactor.verify(setup.realm, await setup.ana(), code);
    await expect(works(previous[0])).resolves.toBe(false);
    await expect(works(renewed[0])).resolves.toBe(true);
    await expect(
      setup.secondFactor.recoveryCodesLeft(await setup.ana()),
    ).resolves.toBe(renewed.length - 1);
  });

  it('keeps the recovery codes when the password is wrong', async () => {
    const [code] = await turnOn();

    await expect(renew.execute(setup.holder, 'wrong')).rejects.toBeInstanceOf(
      WrongPasswordError,
    );
    await expect(
      setup.secondFactor.verify(setup.realm, await setup.ana(), code),
    ).resolves.toBe(true);
  });

  it('has no recovery codes to replace without an app', async () => {
    await expect(
      renew.execute(setup.holder, CURRENT_PASSWORD),
    ).rejects.toBeInstanceOf(OtpNotConfiguredError);
  });

  it('turns off with the current password', async () => {
    await turnOn();

    await remove.execute(setup.holder, CURRENT_PASSWORD);

    expect((await setup.ana()).hasOtp).toBe(false);
  });

  it('cannot be turned off in a realm that requires it', async () => {
    await prepare(aRealm({ name: 'shop', otpRequired: true }));
    await turnOn();

    await expect(
      remove.execute(setup.holder, CURRENT_PASSWORD),
    ).rejects.toBeInstanceOf(OtpRequiredByRealmError);
    expect((await setup.ana()).hasOtp).toBe(true);
  });
});
