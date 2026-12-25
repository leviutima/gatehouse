import { z } from 'zod'

export const envSchema = z.object({
  VITE_GATEHOUSE_ISSUER: z.url({ protocol: /^https?$/ }),
})

export function resolveEnv(buildTime: Record<string, unknown>, runtimeIssuer: string | undefined) {
  return envSchema.parse({
    VITE_GATEHOUSE_ISSUER: runtimeIssuer ?? buildTime.VITE_GATEHOUSE_ISSUER,
  })
}

declare global {
  var gatehouse: { issuer?: string } | undefined
}

export const env = resolveEnv(import.meta.env, globalThis.gatehouse?.issuer)
