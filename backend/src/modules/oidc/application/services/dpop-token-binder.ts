import { Injectable } from '@nestjs/common';
import type { Client } from '../../../clients/domain/entities/client.entity.js';
import { DpopProofVerifier } from '../../../dpop/application/services/dpop-proof-verifier.js';
import type { Realm } from '../../../realms/domain/entities/realm.entity.js';
import { OAuthError } from '../errors/oauth.error.js';
import { RealmIssuer } from '../realm-issuer.js';

export interface DpopTokenRequest {
  realm: Realm;
  client: Client;
  proof: string | undefined;
}

@Injectable()
export class DpopTokenBinder {
  constructor(
    private readonly verifier: DpopProofVerifier,
    private readonly realmIssuer: RealmIssuer,
  ) {}

  async bind({
    realm,
    client,
    proof,
  }: DpopTokenRequest): Promise<string | undefined> {
    if (proof === undefined) {
      if (client.requireDpop) {
        throw new OAuthError(
          'invalid_dpop_proof',
          'This client must prove possession of a key with DPoP',
        );
      }
      return undefined;
    }

    const result = await this.verifier.verify({
      proof,
      method: 'POST',
      url: `${this.realmIssuer.forRealm(realm.name)}/protocol/openid-connect/token`,
    });
    if (!result.valid) {
      throw new OAuthError(result.error, result.description);
    }
    return result.jkt;
  }
}
