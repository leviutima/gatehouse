import { Injectable } from '@nestjs/common';
import type { AccountHolder } from '../account-holder.js';
import { Account, AccountFinder } from '../services/account-finder.js';

@Injectable()
export class GetAccountUseCase {
  constructor(private readonly finder: AccountFinder) {}

  execute(holder: AccountHolder): Promise<Account> {
    return this.finder.find(holder);
  }
}
