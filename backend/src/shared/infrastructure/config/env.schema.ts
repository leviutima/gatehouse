import { z } from 'zod';

const ADMIN_KEYS = [
  'GATEHOUSE_ADMIN_USERNAME',
  'GATEHOUSE_ADMIN_EMAIL',
  'GATEHOUSE_ADMIN_PASSWORD',
] as const;

const MAIL_KEYS = ['GATEHOUSE_SMTP_URL', 'GATEHOUSE_MAIL_FROM'] as const;

const AUDIT_FORWARD_KEYS = [
  'GATEHOUSE_AUDIT_FORWARD_URL',
  'GATEHOUSE_AUDIT_FORWARD_CLIENT_SECRET',
] as const;

const KEY_GROUPS = [
  { keys: ADMIN_KEYS, name: 'GATEHOUSE_ADMIN_*' },
  { keys: MAIL_KEYS, name: 'GATEHOUSE_SMTP_URL / GATEHOUSE_MAIL_FROM' },
  { keys: AUDIT_FORWARD_KEYS, name: 'GATEHOUSE_AUDIT_FORWARD_*' },
] as const;

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(9000),
    GATEHOUSE_ISSUER: z
      .url({ protocol: /^https?$/ })
      .refine((value) => !value.endsWith('/'), 'must not end with "/"')
      .default('http://localhost:9000'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    GATEHOUSE_KEY_ENCRYPTION_KEY: z
      .string()
      .regex(/^[A-Za-z0-9+/]{43}=$/, 'must be 32 bytes encoded as base64'),
    GATEHOUSE_ADMIN_USERNAME: z.string().trim().min(1).optional(),
    GATEHOUSE_ADMIN_EMAIL: z.email().optional(),
    GATEHOUSE_ADMIN_PASSWORD: z.string().min(1).optional(),
    GATEHOUSE_ADMIN_CONSOLE_URL: z.url({ protocol: /^https?$/ }).optional(),
    GATEHOUSE_TRUST_PROXY: z
      .string()
      .trim()
      .transform((value) =>
        value === '' ? false : /^[0-9]+$/.test(value) ? Number(value) : value,
      )
      .optional(),
    GATEHOUSE_SHUTDOWN_DRAIN_SECONDS: z.coerce
      .number()
      .int()
      .min(0)
      .max(60)
      .default(0),
    GATEHOUSE_SMTP_URL: z.url({ protocol: /^smtps?$/ }).optional(),
    GATEHOUSE_MAIL_FROM: z.string().trim().min(1).optional(),
    GATEHOUSE_AUDIT_FORWARD_URL: z
      .url({ protocol: /^https?$/ })
      .refine((value) => !value.endsWith('/'), 'must not end with "/"')
      .optional(),
    GATEHOUSE_AUDIT_FORWARD_CLIENT_ID: z
      .string()
      .min(1)
      .default('gatehouse-events'),
    GATEHOUSE_AUDIT_FORWARD_CLIENT_SECRET: z.string().min(1).optional(),
  })
  .superRefine((env, ctx) => {
    for (const group of KEY_GROUPS) {
      const missing = group.keys.filter((key) => env[key] === undefined);
      if (missing.length === 0 || missing.length === group.keys.length) {
        continue;
      }
      for (const key of missing) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `required when any ${group.name} variable is set`,
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
