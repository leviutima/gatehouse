import { Injectable } from '@nestjs/common';
import { RealmNotFoundError } from '../../../realms/domain/errors/realm-not-found.error.js';
import { RealmRepository } from '../../../realms/domain/repositories/realm.repository.js';
import { SUPPORTED_PROMPTS } from '../../domain/prompt.js';
import { SUPPORTED_SCOPES } from '../../domain/scope.js';
import { RealmIssuer } from '../realm-issuer.js';
import { UI_LOCALES } from '../ui-locales.js';

const CLIENT_AUTH_METHODS = [
  'client_secret_basic',
  'client_secret_post',
  'none',
] as const;

export interface DiscoveryDocument {
  issuer: string;
  authorization_endpoint: string;
  authorization_challenge_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
  jwks_uri: string;
  end_session_endpoint: string;
  revocation_endpoint: string;
  introspection_endpoint: string;
  response_types_supported: string[];
  response_modes_supported: string[];
  grant_types_supported: string[];
  subject_types_supported: string[];
  id_token_signing_alg_values_supported: string[];
  token_endpoint_auth_methods_supported: string[];
  revocation_endpoint_auth_methods_supported: string[];
  introspection_endpoint_auth_methods_supported: string[];
  code_challenge_methods_supported: string[];
  dpop_signing_alg_values_supported: string[];
  prompt_values_supported: string[];
  scopes_supported: string[];
  claims_supported: string[];
  ui_locales_supported: string[];
  authorization_response_iss_parameter_supported: boolean;
}

@Injectable()
export class GetDiscoveryDocumentUseCase {
  constructor(
    private readonly realms: RealmRepository,
    private readonly realmIssuer: RealmIssuer,
  ) {}

  async execute(realmName: string): Promise<DiscoveryDocument> {
    const realm = await this.realms.findByName(realmName);
    if (!realm?.enabled) {
      throw new RealmNotFoundError(realmName);
    }

    const issuer = this.realmIssuer.forRealm(realm.name);
    const endpoint = (name: string) =>
      `${issuer}/protocol/openid-connect/${name}`;
    return {
      issuer,
      authorization_endpoint: endpoint('auth'),
      authorization_challenge_endpoint: endpoint('auth/challenge'),
      token_endpoint: endpoint('token'),
      userinfo_endpoint: endpoint('userinfo'),
      jwks_uri: endpoint('certs'),
      end_session_endpoint: endpoint('logout'),
      revocation_endpoint: endpoint('revoke'),
      introspection_endpoint: endpoint('token/introspect'),
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: [
        'authorization_code',
        'refresh_token',
        'client_credentials',
      ],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['ES256'],
      token_endpoint_auth_methods_supported: [...CLIENT_AUTH_METHODS],
      revocation_endpoint_auth_methods_supported: [...CLIENT_AUTH_METHODS],
      introspection_endpoint_auth_methods_supported: [
        'client_secret_basic',
        'client_secret_post',
      ],
      code_challenge_methods_supported: ['S256'],
      dpop_signing_alg_values_supported: ['ES256'],
      prompt_values_supported: [...SUPPORTED_PROMPTS],
      scopes_supported: [...SUPPORTED_SCOPES],
      claims_supported: [
        'iss',
        'sub',
        'aud',
        'azp',
        'exp',
        'iat',
        'auth_time',
        'nonce',
        'sid',
        'preferred_username',
        'name',
        'email',
        'email_verified',
      ],
      ui_locales_supported: [...UI_LOCALES],
      authorization_response_iss_parameter_supported: true,
    };
  }
}
