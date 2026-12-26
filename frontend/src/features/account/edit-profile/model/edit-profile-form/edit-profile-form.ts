import { z } from 'zod'
import { validationKey } from '@/shared/config'

export const nameMaxLength = 100

export const editProfileFormSchema = z.object({
  name: z.string().trim().max(nameMaxLength, validationKey('nameTooLong')),
})

export type EditProfileFormValues = z.infer<typeof editProfileFormSchema>
