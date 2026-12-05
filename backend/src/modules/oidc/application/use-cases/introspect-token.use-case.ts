import { Injectable } from '@nestjs/common';
import {
  ClientAuthenticator,
  ClientCredentials,
} from '../../../clients/application/services/client-authenticator.js';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import { AccessTokenReader } from '../access-token-reader.js';
import { OAuthError } from '../errors/oauth.error.js';
import { AccessTokenActivity } from '../services/access-token-activity.js';

export interface IntrospectTokenInput {
  realmName: string;
  credentials: ClientCredentials;
  token: string | undefined;
}

export type TokenIntrospection =
  | { active: false }
  | ({
      active: true;
      token_type: 'Bearer' | 'DPoP';
      username?: string;
    } & Record<string, unknown>);

const INACTIVE: TokenIntrospection = { active: false };

@Injectable()
export class IntrospectTokenUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly clientAuthenticator: ClientAuthenticator,
    private readonly accessTokens: AccessTokenReader,
    private readonly activity: AccessTokenActivity,
    private readonly users: UserRepository,
  ) {}

  async execute({
    realmName,
    credentials,
    token,
  }: IntrospectTokenInput): Promise<TokenIntrospection> {
    const realm = await this.realms.findByName(realmName);
    if (!realm?.enabled) {
      throw new RealmNotFoundError(realmName);
    }
    const client = await this.clientAuthenticator.authenticate(
      realm.id,
      credentials,
    );
    if (!client?.isConfidential) {
      throw OAuthError.invalidClient();
    }
    if (!token) {
      throw OAuthError.invalidRequest('token is required');
    }

    const read = await this.accessTokens.read(token);
    if (
      !read ||
      read.realm.id !== realm.id ||
      !(await this.activity.isActive(read))
    ) {
      return INACTIVE;
    }

    const user =
      read.sessionId === undefined
        ? null
        : await this.users.findById(realm.id, read.subject);
    return {
      ...read.claims,
      active: true,
      token_type: read.dpopJkt === undefined ? 'Bearer' : 'DPoP',
      ...(user ? { username: user.username } : {}),
    };
  }
}
