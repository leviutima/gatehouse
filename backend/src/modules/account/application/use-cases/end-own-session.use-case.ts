import { Injectable } from '@nestjs/common';
import { SessionNotFoundError } from '../../../sessions/domain/errors/session-not-found.error.js';
import { SessionRepository } from '../../../sessions/domain/repositories/session.repository.js';
import type { AccountHolder } from '../account-holder.js';
import { AccountFinder } from '../services/account-finder.js';

@Injectable()
export class EndOwnSessionUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly sessions: SessionRepository,
  ) {}

  async execute(holder: AccountHolder, sessionId: string): Promise<void> {
    const { realm, user } = await this.finder.find(holder);
    if (!(await this.sessions.deleteForUser(realm.id, user.id, sessionId))) {
      throw new SessionNotFoundError(sessionId);
    }
  }
}
