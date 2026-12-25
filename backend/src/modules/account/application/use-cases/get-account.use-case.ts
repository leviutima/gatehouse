import { Injectable } from '@nestjs/common';
import { SecondFactor } from '../../../mfa/application/services/second-factor.js';
import type { AccountHolder } from '../account-holder.js';
import { Account, AccountFinder } from '../services/account-finder.js';

export interface AccountDetails extends Account {
  recoveryCodesLeft: number;
}

@Injectable()
export class GetAccountUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly secondFactor: SecondFactor,
  ) {}

  async execute(holder: AccountHolder): Promise<AccountDetails> {
    const account = await this.finder.find(holder);
    return {
      ...account,
      recoveryCodesLeft: await this.secondFactor.recoveryCodesLeft(
        account.user,
      ),
    };
  }
}
