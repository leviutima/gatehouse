import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import {
  SessionRepository,
  type UserSession,
} from '../../../sessions/domain/repositories/session.repository.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';

export interface ListUserSessionsInput {
  realmName: string;
  userId: string;
}

@Injectable()
export class ListUserSessionsUseCase {
  constructor(
    private readonly finder: RealmResourceFinder,
    private readonly sessions: SessionRepository,
    private readonly clock: Clock,
  ) {}

  async execute({
    realmName,
    userId,
  }: ListUserSessionsInput): Promise<UserSession[]> {
    const realm = await this.finder.realm(realmName);
    const user = await this.finder.user(realm, userId);
    const now = this.clock.now();
    const sessions = await this.sessions.listForUser(realm.id, user.id);
    return sessions.filter(({ session }) =>
      session.isActiveAt(now, realm.sessionIdleTimeout),
    );
  }
}
