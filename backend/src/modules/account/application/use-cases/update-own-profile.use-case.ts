import { Injectable } from '@nestjs/common';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import type { AccountHolder } from '../account-holder.js';
import { AccountFinder } from '../services/account-finder.js';

export interface UpdateOwnProfileInput {
  name?: string | null;
}

@Injectable()
export class UpdateOwnProfileUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly users: UserRepository,
  ) {}

  async execute(
    holder: AccountHolder,
    { name }: UpdateOwnProfileInput,
  ): Promise<void> {
    const { user } = await this.finder.find(holder);
    if (name !== undefined && name !== user.name) {
      await this.users.update(user.id, { name });
    }
  }
}
