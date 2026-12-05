import type { Principal } from './principal.js';

export type TokenScheme = 'Bearer' | 'DPoP';

export interface PresentedToken {
  scheme: TokenScheme;
  token: string;
  dpopProof: string | undefined;
  method: string;
  path: string;
}

export type TokenErrorCode =
  'invalid_token' | 'invalid_dpop_proof' | 'use_dpop_nonce';

export type TokenVerification = { dpopNonce?: string } & (
  | { valid: true; principal: Principal }
  | { valid: false; error: TokenErrorCode; description: string }
);

export abstract class TokenVerifier {
  abstract verify(presented: PresentedToken): Promise<TokenVerification>;
}
