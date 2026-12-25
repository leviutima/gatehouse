import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Field, Input } from '@leviutima/ds'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { requestEmailChange } from '@/entities/account'
import type { Account } from '@/entities/account'
import { apiErrorCode, apiErrorText } from '@/shared/api'
import { fallbackLanguage, isLanguage, translateMessage } from '@/shared/config'
import {
  changeEmailFormSchema,
  serverErrorField,
} from '../model/change-email-form/change-email-form.ts'
import type { ChangeEmailFormValues } from '../model/change-email-form/change-email-form.ts'

interface ChangeEmailFormProps {
  realm: string
  account: Account
  onSent(to: string): void
  onCancel(): void
}

export function ChangeEmailForm({ realm, account, onSent, onCancel }: ChangeEmailFormProps) {
  const { t, i18n } = useTranslation()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangeEmailFormValues>({
    resolver: zodResolver(changeEmailFormSchema),
    defaultValues: {
      newEmail: account.emailVerified ? '' : account.email,
      currentPassword: '',
    },
  })

  const submit = handleSubmit(async (values) => {
    const locale = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : fallbackLanguage
    try {
      await requestEmailChange(realm, { ...values, locale })
      onSent(values.newEmail)
    } catch (error) {
      setError(
        serverErrorField(apiErrorCode(error)),
        { message: apiErrorText(error, t, t('account.email.failed')) },
        { shouldFocus: true },
      )
    }
  })

  return (
    <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {account.emailVerified ? t('account.email.intro') : t('account.email.introUnverified')}
      </p>
      <Field
        label={account.emailVerified ? t('account.email.new') : t('account.email.title')}
        error={translateMessage(t, errors.newEmail?.message)}
      >
        <Input {...register('newEmail')} type="email" autoComplete="email" autoFocus />
      </Field>
      <Field
        label={t('account.password.current')}
        error={translateMessage(t, errors.currentPassword?.message)}
      >
        <Input {...register('currentPassword')} type="password" autoComplete="current-password" />
      </Field>
      {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
      <div className="flex items-center gap-2">
        <Button type="submit" loading={isSubmitting}>
          {t('account.email.submit')}
        </Button>
        <Button variant="ghost" disabled={isSubmitting} onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  )
}
