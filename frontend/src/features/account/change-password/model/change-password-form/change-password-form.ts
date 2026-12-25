import { z } from 'zod'
import { validationKey } from '@/shared/config'

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, validationKey('enterPassword')),
    newPassword: z.string().min(1, validationKey('enterPassword')),
    repeatedPassword: z.string(),
  })
  .refine((values) => values.newPassword === values.repeatedPassword, {
    path: ['repeatedPassword'],
    message: validationKey('passwordsDiffer'),
  })

export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>

export const emptyChangePasswordForm: ChangePasswordFormValues = {
  currentPassword: '',
  newPassword: '',
  repeatedPassword: '',
}

export function serverErrorField(
  code: string | undefined,
): 'currentPassword' | 'newPassword' | 'root' {
  switch (code) {
    case 'wrong_password':
      return 'currentPassword'
    case 'weak_password':
      return 'newPassword'
    default:
      return 'root'
  }
}
