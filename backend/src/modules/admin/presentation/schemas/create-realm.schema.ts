import { z } from 'zod';
import { LoginIdentifier } from '../../../realms/domain/login-identifier.js';

export const createRealmSchema = z.object({
  name: z.string().meta({ example: 'shop' }),
  displayName: z.string().meta({ example: 'Shop' }),
  loginIdentifier: z.enum(LoginIdentifier).optional(),
  passwordMinLength: z.number().int().optional(),
  accessTokenLifespan: z
    .number()
    .int()
    .optional()
    .meta({ description: 'Seconds' }),
  sessionIdleTimeout: z
    .number()
    .int()
    .optional()
    .meta({ description: 'Seconds' }),
  sessionMaxLifespan: z
    .number()
    .int()
    .optional()
    .meta({ description: 'Seconds' }),
  bruteForceProtected: z.boolean().optional(),
  maxLoginFailures: z.number().int().optional(),
  lockoutDuration: z.number().int().optional().meta({ description: 'Seconds' }),
  keyRotationDays: z.number().int().nullable().optional().meta({
    description:
      'Days between automatic signing key rotations. null turns automatic rotation off.',
  }),
  otpRequired: z.boolean().optional().meta({
    description:
      'Users must sign in with a code from an authenticator app. Users without one set it up at their next sign-in.',
  }),
  emailVerificationRequired: z.boolean().optional().meta({
    description:
      'Users with an unverified email must open a link sent to it before they can sign in. Needs an SMTP server.',
  }),
  admin: z
    .object({
      username: z.string().optional(),
      email: z.email(),
      password: z.string(),
    })
    .optional()
    .meta({ description: 'First admin of the new realm' }),
});

export type CreateRealmRequest = z.infer<typeof createRealmSchema>;
