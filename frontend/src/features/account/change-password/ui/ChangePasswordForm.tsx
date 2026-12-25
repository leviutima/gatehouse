import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Field, Input } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { changeOwnPassword } from '@/entities/account'
import type { Account } from '@/entities/account'
import { ownSessionsQueryKey } from '@/entities/user-session'
import { apiErrorCode, apiErrorText } from '@/shared/api'
import { translateMessage } from '@/shared/config'
import {
  changePasswordFormSchema,
  emptyChangePasswordForm,
  serverErrorField,
} from '../model/change-password-form/change-password-form.ts'
import type { ChangePasswordFormValues } from '../model/change-password-form/change-password-form.ts'

interface ChangePasswordFormProps {
  realm: string
  account: Account
}

export function ChangePasswordForm({ realm, account }: ChangePasswordFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: ({ currentPassword, newPassword }: ChangePasswordFormValues) =>
      changeOwnPassword(realm, { currentPassword, newPassword }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ownSessionsQueryKey(realm) }),
  })
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: emptyChangePasswordForm,
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
      reset(emptyChangePasswordForm)
    } catch (error) {
      setError(
        serverErrorField(apiErrorCode(error)),
        { message: apiErrorText(error, t, t('account.password.failed')) },
        { shouldFocus: true },
      )
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-md flex-col gap-4">
      <input type="text" autoComplete="username" value={account.username} readOnly hidden />
      <Field
        label={t('account.password.current')}
        error={translateMessage(t, errors.currentPassword?.message)}
      >
        <Input {...register('currentPassword')} type="password" autoComplete="current-password" />
      </Field>
      <Field
        label={t('account.password.new')}
        hint={t('account.password.newHint', { min: account.passwordMinLength })}
        error={translateMessage(t, errors.newPassword?.message)}
      >
        <Input {...register('newPassword')} type="password" autoComplete="new-password" />
      </Field>
      <Field
        label={t('account.password.repeat')}
        error={translateMessage(t, errors.repeatedPassword?.message)}
      >
        <Input {...register('repeatedPassword')} type="password" autoComplete="new-password" />
      </Field>
      {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={isSubmitting}>
          {t('account.password.submit')}
        </Button>
        {save.isSuccess && (
          <p className="text-sm text-muted-foreground" role="status">
            {t('account.password.changed')}
          </p>
        )}
      </div>
    </form>
  )
}
