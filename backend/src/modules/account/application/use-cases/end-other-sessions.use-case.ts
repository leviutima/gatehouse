import { Injectable } from '@nestjs/common';
import { SessionRepository } from '../../../sessions/domain/repositories/session.repository.js';
import type { AccountHolder } from '../account-holder.js';
import { AccountFinder } from '../services/account-finder.js';

@Injectable()
export class EndOtherSessionsUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly sessions: SessionRepository,
  ) {}

  async execute(holder: AccountHolder): Promise<void> {
    const { realm, user } = await this.finder.find(holder);
    await this.sessions.deleteOthersForUser(
      realm.id,
      user.id,
      holder.sessionId,
    );
  }
}
