import { Injectable } from '@nestjs/common';
import { SecretHasher } from '../../../../shared/application/crypto/secret-hasher.js';
import { Clock } from '../../../../shared/application/time/clock.js';
import {
  ClientAuthenticator,
  ClientCredentials,
} from '../../../clients/application/services/client-authenticator.js';
import type { Client } from '../../../clients/domain/entities/client.entity.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import { RefreshTokenRepository } from '../../domain/repositories/refresh-token.repository.js';
import { RevokedAccessTokenRepository } from '../../domain/repositories/revoked-access-token.repository.js';
import { AccessTokenReader } from '../access-token-reader.js';
import { OAuthError } from '../errors/oauth.error.js';
import { RefreshFamilyRevoker } from '../services/refresh-family-revoker.js';

export interface RevokeTokenInput {
  realmName: string;
  credentials: ClientCredentials;
  token: string | undefined;
  tokenTypeHint: string | undefined;
}

const REFRESH_TOKEN_HINT = 'refresh_token';

type Revoker = (
  realm: Realm,
  client: Client,
  token: string,
) => Promise<boolean>;

@Injectable()
export class RevokeTokenUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly clientAuthenticator: ClientAuthenticator,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly secretHasher: SecretHasher,
    private readonly accessTokens: AccessTokenReader,
    private readonly revokedTokens: RevokedAccessTokenRepository,
    private readonly familyRevoker: RefreshFamilyRevoker,
    private readonly clock: Clock,
  ) {}

  async execute({
    realmName,
    credentials,
    token,
    tokenTypeHint,
  }: RevokeTokenInput): Promise<void> {
    const realm = await this.realms.findByName(realmName);
    if (!realm?.enabled) {
      throw new RealmNotFoundError(realmName);
    }
    const client = await this.clientAuthenticator.authenticate(
      realm.id,
      credentials,
    );
    if (!client) {
      throw OAuthError.invalidClient();
    }
    if (!token) {
      throw OAuthError.invalidRequest('token is required');
    }

    const revokers: Revoker[] =
      tokenTypeHint === REFRESH_TOKEN_HINT
        ? [this.revokeRefreshToken, this.revokeAccessToken]
        : [this.revokeAccessToken, this.revokeRefreshToken];
    for (const revoke of revokers) {
      if (await revoke(realm, client, token)) {
        return;
      }
    }
  }

  private readonly revokeAccessToken: Revoker = async (
    realm,
    client,
    token,
  ) => {
    const read = await this.accessTokens.read(token);
    if (!read || read.realm.id !== realm.id) {
      return false;
    }
    if (read.clientId === client.clientId) {
      await this.revokedTokens.revoke({
        jti: read.tokenId,
        realmId: realm.id,
        expiresAt: read.expiresAt,
      });
      await this.revokedTokens.deleteExpired(this.clock.now());
    }
    return true;
  };

  private readonly revokeRefreshToken: Revoker = async (
    realm,
    client,
    token,
  ) => {
    const stored = await this.refreshTokens.findByTokenHash(
      this.secretHasher.hash(token),
    );
    if (!stored || stored.realmId !== realm.id) {
      return false;
    }
    if (stored.clientId === client.id) {
      await this.familyRevoker.revoke(stored.familyId);
    }
    return true;
  };
}
