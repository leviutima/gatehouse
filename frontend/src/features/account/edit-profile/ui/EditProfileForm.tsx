import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Field, Input } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { accountQueryKey, updateProfile } from '@/entities/account'
import type { Account } from '@/entities/account'
import { apiErrorText } from '@/shared/api'
import { translateMessage } from '@/shared/config'
import {
  editProfileFormSchema,
  nameMaxLength,
} from '../model/edit-profile-form/edit-profile-form.ts'
import type { EditProfileFormValues } from '../model/edit-profile-form/edit-profile-form.ts'

interface EditProfileFormProps {
  realm: string
  account: Account
}

export function EditProfileForm({ realm, account }: EditProfileFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: ({ name }: EditProfileFormValues) => updateProfile(realm, { name: name || null }),
    onSuccess: (saved) => queryClient.setQueryData(accountQueryKey(realm), saved),
  })
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<EditProfileFormValues>({
    resolver: zodResolver(editProfileFormSchema),
    defaultValues: { name: account.name ?? '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync(values)
      reset({ name: saved.name ?? '' })
    } catch (error) {
      setError('root', { message: apiErrorText(error, t, t('account.profile.failed')) })
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-md flex-col gap-4">
      <Field
        label={t('account.profile.name')}
        hint={t('account.profile.nameHint')}
        error={translateMessage(t, errors.name?.message, { max: nameMaxLength })}
      >
        <Input
          {...register('name')}
          autoComplete="name"
          placeholder={t('account.profile.namePlaceholder')}
        />
      </Field>
      <Field label={t('users.about.username')} hint={t('account.profile.usernameHint')}>
        <Input
          value={account.username}
          readOnly
          className="bg-subtle text-muted-foreground"
        />
      </Field>
      {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          {t('common.saveChanges')}
        </Button>
        {save.isSuccess && !isDirty && (
          <p className="text-sm text-muted-foreground" role="status">
            {t('common.saved')}
          </p>
        )}
      </div>
    </form>
  )
}
