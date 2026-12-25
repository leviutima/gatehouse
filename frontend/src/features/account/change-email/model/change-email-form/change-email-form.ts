import { z } from 'zod'
import { validationKey } from '@/shared/config'

export const changeEmailFormSchema = z.object({
  newEmail: z.string().trim().pipe(z.email(validationKey('enterValidEmail'))),
  currentPassword: z.string().min(1, validationKey('enterPassword')),
})

export type ChangeEmailFormValues = z.infer<typeof changeEmailFormSchema>

export function serverErrorField(
  code: string | undefined,
): 'newEmail' | 'currentPassword' | 'root' {
  switch (code) {
    case 'email_unchanged':
      return 'newEmail'
    case 'wrong_password':
      return 'currentPassword'
    default:
      return 'root'
  }
}
