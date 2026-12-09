import { z } from 'zod';
import type { SigningKey } from '../../../signing-keys/domain/entities/signing-key.entity.js';
import { SigningKeyStatus } from '../../../signing-keys/domain/signing-key-status.js';

export const kidSchema = z.uuid();

export const signingKeyResponseSchema = z.object({
  kid: z.string(),
  algorithm: z.string(),
  status: z.enum(SigningKeyStatus).meta({
    description:
      'ACTIVE signs new tokens. PASSIVE only verifies tokens it signed before.',
  }),
  createdAt: z.iso.datetime(),
  retireAt: z.iso.datetime().nullable().meta({
    description:
      'When a passive key leaves the JWKS, after the last token it signed expired. Null for the active key.',
  }),
});

export const signingKeyListResponseSchema = z.array(signingKeyResponseSchema);

export type SigningKeyResponse = z.infer<typeof signingKeyResponseSchema>;

export function toSigningKeyResponse(key: SigningKey): SigningKeyResponse {
  return {
    kid: key.kid,
    algorithm: key.algorithm,
    status: key.status,
    createdAt: key.createdAt.toISOString(),
    retireAt: key.retireAt?.toISOString() ?? null,
  };
}
