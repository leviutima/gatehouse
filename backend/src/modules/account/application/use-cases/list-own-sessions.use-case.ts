import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import {
  SessionRepository,
  type UserSession,
} from '../../../sessions/domain/repositories/session.repository.js';
import type { AccountHolder } from '../account-holder.js';
import { AccountFinder } from '../services/account-finder.js';

@Injectable()
export class ListOwnSessionsUseCase {
  constructor(
    private readonly finder: AccountFinder,
    private readonly sessions: SessionRepository,
    private readonly clock: Clock,
  ) {}

  async execute(holder: AccountHolder): Promise<UserSession[]> {
    const { realm, user } = await this.finder.find(holder);
    const now = this.clock.now();
    const sessions = await this.sessions.listForUser(realm.id, user.id);
    return sessions.filter(({ session }) =>
      session.isActiveAt(now, realm.sessionIdleTimeout),
    );
  }
}
