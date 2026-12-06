import { z } from 'zod';

export const introspectionResponseSchema = z
  .object({
    active: z.boolean().meta({
      description:
        'Whether the token is still valid. An inactive token gets only this field',
    }),
    token_type: z.enum(['Bearer', 'DPoP']).optional(),
    username: z.string().optional().meta({ description: 'User tokens only' }),
    iss: z.string().optional(),
    sub: z.string().optional(),
    aud: z.string().optional(),
    client_id: z.string().optional(),
    scope: z.string().optional(),
    iat: z.number().int().optional(),
    exp: z.number().int().optional(),
    jti: z.string().optional(),
    sid: z.string().optional(),
    cnf: z
      .object({ jkt: z.string() })
      .optional()
      .meta({ description: 'Thumbprint of the DPoP key a bound token needs' }),
    realm_access: z.object({ roles: z.array(z.string()) }).optional(),
    resource_access: z
      .record(z.string(), z.object({ roles: z.array(z.string()) }))
      .optional(),
  })
  .meta({
    description:
      'RFC 7662 response: the claims of an active access token, or only active false',
  });
