import { Injectable } from '@nestjs/common';
import { MailSender } from '../../../../shared/application/mail/mail-sender.js';
import { SecondFactor } from '../../../mfa/application/services/second-factor.js';
import type { AccountHolder } from '../account-holder.js';
import { Account, AccountFinder } from '../services/account-finder.js';

export interface AccountDetails extends Account {
  recoveryCodesLeft: number;
  canChangeEmail: boolean;
}

@Injectable()
export class GetAccountUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly secondFactor: SecondFactor,
    private readonly mail: MailSender,
  ) {}

  async execute(holder: AccountHolder): Promise<AccountDetails> {
    const account = await this.finder.find(holder);
    return {
      ...account,
      recoveryCodesLeft: await this.secondFactor.recoveryCodesLeft(
        account.user,
      ),
      canChangeEmail: this.mail.enabled,
    };
  }
}
