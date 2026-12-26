import { z } from 'zod';
import type { User } from '../../../users/domain/entities/user.entity.js';

export const userIdSchema = z.uuid();

export const listUsersQuerySchema = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  search: z
    .string()
    .trim()
    .max(255)
    .optional()
    .transform((value) => value || undefined),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export const createUserSchema = z.object({
  username: z
    .string()
    .optional()
    .meta({ description: 'Ignored when the realm uses the email as username' }),
  email: z.email(),
  password: z.string(),
});

export type CreateUserRequest = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .strictObject({
    enabled: z.boolean(),
    emailVerified: z.boolean(),
  })
  .partial();

export type UpdateUserRequest = z.infer<typeof updateUserSchema>;

export const resetPasswordSchema = z.object({ password: z.string() });

export type ResetPasswordRequest = z.infer<typeof resetPasswordSchema>;

export const userResponseSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  name: z.string().nullable().meta({
    description: 'Full name the user filled in on the own profile',
  }),
  email: z.string(),
  emailVerified: z.boolean(),
  enabled: z.boolean(),
  loginFailures: z.number().int().meta({
    description:
      'Consecutive wrong passwords counted by the brute force protection',
  }),
  lockedUntil: z.iso.datetime().nullable().meta({
    description:
      'When the lockout ends. The user is locked only while this is in the future.',
  }),
  otpConfigured: z.boolean().meta({
    description:
      'Whether the user signs in with a code from an authenticator app',
  }),
  anonymizedAt: z.iso.datetime().nullable().meta({
    description:
      'When the personal data of the user was wiped. An anonymized user keeps only the id and cannot be changed or sign in.',
  }),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type UserResponse = z.infer<typeof userResponseSchema>;

export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    enabled: user.enabled,
    loginFailures: user.loginFailures,
    lockedUntil: user.lockedUntil?.toISOString() ?? null,
    otpConfigured: user.hasOtp,
    anonymizedAt: user.anonymizedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
