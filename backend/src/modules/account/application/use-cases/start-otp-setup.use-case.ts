import { Injectable } from '@nestjs/common';
import {
  OtpSetup,
  SecondFactor,
} from '../../../mfa/application/services/second-factor.js';
import { OtpAlreadyConfiguredError } from '../../domain/errors/otp-already-configured.error.js';
import type { AccountHolder } from '../account-holder.js';
import { AccountFinder } from '../services/account-finder.js';
import { CurrentPassword } from '../services/current-password.js';
import { OtpSetupTokens } from '../services/otp-setup-tokens.js';

export interface StartedOtpSetup extends OtpSetup {
  setupToken: string;
}

@Injectable()
export class StartOtpSetupUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly currentPassword: CurrentPassword,
    private readonly secondFactor: SecondFactor,
    private readonly setupTokens: OtpSetupTokens,
  ) {}

  async execute(
    holder: AccountHolder,
    currentPassword: string,
  ): Promise<StartedOtpSetup> {
    const account = await this.finder.find(holder);
    const { realm, user } = account;
    if (user.hasOtp) {
      throw new OtpAlreadyConfiguredError();
    }
    await this.currentPassword.assertCorrect(account, currentPassword);
    const encryptedSecret = this.secondFactor.newEncryptedSecret();
    return {
      ...this.secondFactor.setup(realm, user, encryptedSecret),
      setupToken: this.setupTokens.issue(user, encryptedSecret),
    };
  }
}
