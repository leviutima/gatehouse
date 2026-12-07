import { z } from 'zod'
import { validationKey } from '@/shared/config'

export const createUserSchema = z.object({
  username: z.string().trim(),
  email: z.email(validationKey('enterValidEmail')),
  password: z.string().min(1, validationKey('enterPassword')),
})

export type CreateUserValues = z.infer<typeof createUserSchema>
