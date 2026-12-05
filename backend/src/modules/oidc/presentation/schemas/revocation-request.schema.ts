import { z } from 'zod';

export const revocationRequestSchema = z.object({
  token: z.string().min(1).optional().meta({
    description: 'The access token or refresh token to revoke',
  }),
  token_type_hint: z.string().optional().meta({
    description:
      'access_token or refresh_token: where to look first. Other values are ignored',
    example: 'refresh_token',
  }),
  client_id: z.string().min(1).optional().meta({
    description: 'client_secret_post, or a public client identifying itself',
  }),
  client_secret: z
    .string()
    .min(1)
    .optional()
    .meta({ description: 'client_secret_post only' }),
});

export type RevocationRequest = z.infer<typeof revocationRequestSchema>;
