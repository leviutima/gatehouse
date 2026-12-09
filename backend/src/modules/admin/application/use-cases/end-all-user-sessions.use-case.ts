import { Injectable } from '@nestjs/common';
import { SessionRepository } from '../../../sessions/domain/repositories/session.repository.js';
import { RealmResourceFinder } from '../services/realm-resource-finder.js';

export interface EndAllUserSessionsInput {
  realmName: string;
  userId: string;
}

@Injectable()
export class EndAllUserSessionsUseCase {
  constructor(
    private readonly finder: RealmResourceFinder,
    private readonly sessions: SessionRepository,
  ) {}

  async execute({ realmName, userId }: EndAllUserSessionsInput): Promise<void> {
    const realm = await this.finder.realm(realmName);
    const user = await this.finder.user(realm, userId);
    await this.sessions.deleteAllForUser(realm.id, user.id);
  }
}
