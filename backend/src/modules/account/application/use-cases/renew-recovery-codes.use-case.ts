import { Injectable } from '@nestjs/common';
import { SecondFactor } from '../../../mfa/application/services/second-factor.js';
import { OtpNotConfiguredError } from '../../domain/errors/otp-not-configured.error.js';
import type { AccountHolder } from '../account-holder.js';
import { AccountFinder } from '../services/account-finder.js';
import { CurrentPassword } from '../services/current-password.js';

@Injectable()
export class RenewRecoveryCodesUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly currentPassword: CurrentPassword,
    private readonly secondFactor: SecondFactor,
  ) {}

  async execute(
    holder: AccountHolder,
    currentPassword: string,
  ): Promise<string[]> {
    const account = await this.finder.find(holder);
    if (!account.user.hasOtp) {
      throw new OtpNotConfiguredError();
    }
    await this.currentPassword.assertCorrect(account, currentPassword);
    return this.secondFactor.renewRecoveryCodes(account.realm, account.user);
  }
}
