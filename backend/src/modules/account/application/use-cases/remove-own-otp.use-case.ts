import { Injectable } from '@nestjs/common';
import { SecondFactor } from '../../../mfa/application/services/second-factor.js';
import { OtpRequiredByRealmError } from '../../domain/errors/otp-required-by-realm.error.js';
import type { AccountHolder } from '../account-holder.js';
import { AccountFinder } from '../services/account-finder.js';
import { CurrentPassword } from '../services/current-password.js';

@Injectable()
export class RemoveOwnOtpUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly currentPassword: CurrentPassword,
    private readonly secondFactor: SecondFactor,
  ) {}

  async execute(holder: AccountHolder, currentPassword: string): Promise<void> {
    const account = await this.finder.find(holder);
    if (account.realm.otpRequired) {
      throw new OtpRequiredByRealmError();
    }
    await this.currentPassword.assertCorrect(account, currentPassword);
    await this.secondFactor.reset(account.user);
  }
}
