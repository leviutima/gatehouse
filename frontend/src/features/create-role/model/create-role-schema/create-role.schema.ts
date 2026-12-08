import { z } from 'zod'
import { validationKey } from '@/shared/config'

const ROLE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/

export const createRoleSchema = z.object({
  name: z
    .string()
    .min(1, validationKey('enterName'))
    .regex(ROLE_NAME_PATTERN, validationKey('roleNamePattern')),
  description: z.string().max(255, validationKey('descriptionTooLong')),
})

export type CreateRoleValues = z.infer<typeof createRoleSchema>
