import { z } from 'zod';
import { UI_LOCALES } from '../../../oidc/application/ui-locales.js';
import { qrCodeShape } from '../../../../shared/presentation/qr/qr-code-shape.js';
import type { AccountDetails } from '../../application/use-cases/get-account.use-case.js';
import type { StartedOtpSetup } from '../../application/use-cases/start-otp-setup.use-case.js';

export const accountResponseSchema = z.object({
  realmDisplayName: z.string(),
  username: z.string(),
  name: z.string().nullable(),
  email: z.string(),
  emailVerified: z.boolean(),
  canChangeEmail: z.boolean().meta({
    description: 'False when Gatehouse has no SMTP server to send the link.',
  }),
  otpConfigured: z.boolean(),
  otpRequired: z.boolean().meta({
    description:
      'Whether the realm requires two-step verification, so it cannot be turned off.',
  }),
  recoveryCodesLeft: z.number().int().meta({
    description: 'Recovery codes that were not used yet.',
  }),
  passwordMinLength: z.number().int(),
  createdAt: z.iso.datetime(),
});

export type AccountResponse = z.infer<typeof accountResponseSchema>;

export function toAccountResponse({
  realm,
  user,
  recoveryCodesLeft,
  canChangeEmail,
}: AccountDetails): AccountResponse {
  return {
    realmDisplayName: realm.displayName,
    username: user.username,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    canChangeEmail,
    otpConfigured: user.hasOtp,
    otpRequired: realm.otpRequired,
    recoveryCodesLeft,
    passwordMinLength: realm.passwordPolicy.minLength,
    createdAt: user.createdAt.toISOString(),
  };
}

export const updateProfileSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .max(100)
    .nullable()
    .transform((name) => name || null)
    .optional()
    .meta({ description: 'Null or blank clears it.' }),
});

export type UpdateProfileRequest = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(1),
});

export type ChangePasswordRequest = z.infer<typeof changePasswordSchema>;

export const changeEmailSchema = z.object({
  currentPassword: z.string().min(1),
  newEmail: z.email(),
  locale: z.enum(UI_LOCALES).optional().meta({
    description: 'Language of the emails and pages of this change.',
  }),
});

export type ChangeEmailRequest = z.infer<typeof changeEmailSchema>;

export const currentPasswordSchema = z.object({
  currentPassword: z.string().min(1),
});

export type CurrentPasswordRequest = z.infer<typeof currentPasswordSchema>;

export const otpSetupResponseSchema = z.object({
  setupToken: z.string().meta({
    description: 'Send it back with the first code. Valid for 10 minutes.',
  }),
  secret: z.string(),
  otpauthUri: z.string(),
  qrCode: z
    .object({ size: z.number().int(), path: z.string() })
    .meta({ description: 'SVG path of the QR code in a size × size box.' }),
});

export type OtpSetupResponse = z.infer<typeof otpSetupResponseSchema>;

export function toOtpSetupResponse({
  setupToken,
  secret,
  otpauthUri,
}: StartedOtpSetup): OtpSetupResponse {
  return { setupToken, secret, otpauthUri, qrCode: qrCodeShape(otpauthUri) };
}

export const confirmOtpSchema = z.object({
  setupToken: z.string().min(1).max(2048),
  code: z.string().min(1).max(32),
});

export type ConfirmOtpRequest = z.infer<typeof confirmOtpSchema>;

export const recoveryCodesResponseSchema = z.object({
  recoveryCodes: z.array(z.string()).meta({
    description: 'Shown only once. Each one replaces a single code.',
  }),
});

export type RecoveryCodesResponse = z.infer<typeof recoveryCodesResponseSchema>;
