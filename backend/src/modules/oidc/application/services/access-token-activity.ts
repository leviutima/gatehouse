import { Injectable } from '@nestjs/common';
import { Clock } from '../../../../shared/application/time/clock.js';
import { ClientRepository } from '../../../clients/domain/repositories/client.repository.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { SessionManager } from '../../../sessions/application/services/session-manager.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { RevokedAccessTokenRepository } from '../../domain/repositories/revoked-access-token.repository.js';

export interface AccessTokenHolder {
  realm: Realm;
  tokenId: string;
  clientId: string;
  subject: string;
  issuedAt: Date;
  sessionId?: string;
}

@Injectable()
export class AccessTokenActivity {
  constructor(
    private readonly clients: ClientRepository,
    private readonly sessions: SessionManager,
    private readonly users: UserRepository,
    private readonly revokedTokens: RevokedAccessTokenRepository,
    private readonly clock: Clock,
  ) {}

  async isActive({
    realm,
    tokenId,
    clientId,
    subject,
    issuedAt,
    sessionId,
  }: AccessTokenHolder): Promise<boolean> {
    const client = await this.clients.findByClientId(realm.id, clientId);
    if (!client?.enabled || client.revokesTokensIssuedAt(issuedAt)) {
      return false;
    }
    if (await this.revokedTokens.isRevoked(tokenId)) {
      return false;
    }
    if (sessionId === undefined) {
      return subject === client.id;
    }

    const session = await this.sessions.find(sessionId);
    if (
      !session ||
      session.realmId !== realm.id ||
      session.userId !== subject ||
      !session.isActiveAt(this.clock.now(), realm.sessionIdleTimeout)
    ) {
      return false;
    }

    const user = await this.users.findById(realm.id, subject);
    return user?.enabled === true;
  }
}
