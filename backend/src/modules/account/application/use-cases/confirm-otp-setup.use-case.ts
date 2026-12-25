import { Injectable } from '@nestjs/common';
import { SecondFactor } from '../../../mfa/application/services/second-factor.js';
import { LoginAttempts } from '../../../users/application/services/login-attempts.js';
import { AccountLockedError } from '../../domain/errors/account-locked.error.js';
import { InvalidOtpCodeError } from '../../domain/errors/invalid-otp-code.error.js';
import { OtpAlreadyConfiguredError } from '../../domain/errors/otp-already-configured.error.js';
import { OtpSetupExpiredError } from '../../domain/errors/otp-setup-expired.error.js';
import type { AccountHolder } from '../account-holder.js';
import { AccountFinder } from '../services/account-finder.js';
import { OtpSetupTokens } from '../services/otp-setup-tokens.js';

export interface ConfirmOtpSetupInput {
  setupToken: string;
  code: string;
}

@Injectable()
export class ConfirmOtpSetupUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly secondFactor: SecondFactor,
    private readonly setupTokens: OtpSetupTokens,
    private readonly attempts: LoginAttempts,
  ) {}

  async execute(
    holder: AccountHolder,
    { setupToken, code }: ConfirmOtpSetupInput,
  ): Promise<string[]> {
    const { realm, user } = await this.finder.find(holder);
    if (user.hasOtp) {
      throw new OtpAlreadyConfiguredError();
    }
    if (this.attempts.isLocked(realm, user)) {
      throw new AccountLockedError();
    }
    const encryptedSecret = this.setupTokens.secretFrom(setupToken, user);
    if (encryptedSecret === null) {
      throw new OtpSetupExpiredError();
    }
    const recoveryCodes = await this.secondFactor.enroll(
      realm,
      user,
      encryptedSecret,
      code,
    );
    if (!recoveryCodes) {
      throw new InvalidOtpCodeError();
    }
    return recoveryCodes;
  }
}
