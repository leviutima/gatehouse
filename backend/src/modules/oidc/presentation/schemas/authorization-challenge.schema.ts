import { z } from 'zod';

export const authorizationChallengeRequestSchema = z.object({
  client_id: z.string().min(1),
  redirect_uri: z.string().min(1),
  scope: z.string().optional(),
  code_challenge: z.string().min(1),
  code_challenge_method: z.string().min(1).meta({ example: 'S256' }),
  nonce: z.string().optional(),
  dpop_jkt: z.string().optional(),
  username: z.string().optional().meta({ description: 'First step' }),
  password: z.string().optional().meta({ description: 'First step' }),
  auth_session: z.string().min(1).optional().meta({
    description: 'Second step: the value the first step answered with',
  }),
  otp: z.string().optional().meta({
    description: 'Second step: authenticator or recovery code',
  }),
});

export const authorizationChallengeResponseSchema = z.object({
  authorization_code: z.string(),
});

export type AuthorizationChallengeResponse = z.infer<
  typeof authorizationChallengeResponseSchema
>;

export const authorizationChallengeErrorSchema = z.object({
  error: z.enum([
    'access_denied',
    'insufficient_authorization',
    'invalid_session',
    'redirect_to_web',
  ]),
  error_description: z.string(),
  auth_session: z.string().optional(),
});

export type AuthorizationChallengeError = z.infer<
  typeof authorizationChallengeErrorSchema
>;
