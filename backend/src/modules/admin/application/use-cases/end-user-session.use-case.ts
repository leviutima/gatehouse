import { Injectable } from '@nestjs/common';
import { SessionNotFoundError } from '../../../sessions/domain/errors/session-not-found.error.js';
import { SessionRepository } from '../../../sessions/domain/repositories/session.repository.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';

export interface EndUserSessionInput {
  realmName: string;
  userId: string;
  sessionId: string;
}

@Injectable()
export class EndUserSessionUseCase {
  constructor(
    private readonly finder: RealmResourceFinder,
    private readonly sessions: SessionRepository,
  ) {}

  async execute({
    realmName,
    userId,
    sessionId,
  }: EndUserSessionInput): Promise<void> {
    const realm = await this.finder.realm(realmName);
    const user = await this.finder.user(realm, userId);
    if (!(await this.sessions.deleteForUser(realm.id, user.id, sessionId))) {
      throw new SessionNotFoundError(sessionId);
    }
  }
}
