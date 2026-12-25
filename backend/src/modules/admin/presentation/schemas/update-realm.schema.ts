import { z } from 'zod';

export const updateRealmSchema = z
  .strictObject({
    displayName: z.string(),
    enabled: z.boolean(),
    passwordMinLength: z.number().int(),
    sessionIdleTimeout: z.number().int().meta({ description: 'Seconds' }),
    sessionMaxLifespan: z.number().int().meta({ description: 'Seconds' }),
    accessTokenLifespan: z.number().int().meta({ description: 'Seconds' }),
    bruteForceProtected: z.boolean(),
    maxLoginFailures: z.number().int(),
    lockoutDuration: z.number().int().meta({ description: 'Seconds' }),
    keyRotationDays: z.number().int().nullable().meta({
      description:
        'Days between automatic signing key rotations. null turns automatic rotation off.',
    }),
    otpRequired: z.boolean().meta({
      description:
        'Users must sign in with a code from an authenticator app. Users without one set it up at their next sign-in.',
    }),
    emailVerificationRequired: z.boolean().meta({
      description:
        'Users with an unverified email must open a link sent to it before they can sign in. Needs an SMTP server.',
    }),
  })
  .partial()
  .meta({
    description:
      'The name and the login identifier cannot change after the realm is created.',
  });

export type UpdateRealmRequest = z.infer<typeof updateRealmSchema>;
