import { z } from 'zod';

export const introspectionRequestSchema = z.object({
  token: z.string().min(1).optional().meta({
    description: 'The access token to inspect',
  }),
  token_type_hint: z.string().optional().meta({
    description: 'Accepted and ignored: only access tokens can be introspected',
    example: 'access_token',
  }),
  client_id: z.string().min(1).optional().meta({
    description: 'client_secret_post only',
  }),
  client_secret: z
    .string()
    .min(1)
    .optional()
    .meta({ description: 'client_secret_post only' }),
});

export type IntrospectionRequest = z.infer<typeof introspectionRequestSchema>;
