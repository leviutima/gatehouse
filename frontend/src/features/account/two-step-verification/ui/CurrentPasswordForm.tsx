import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Field, Input } from '@leviutima/ds'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { apiErrorCode, apiErrorText } from '@/shared/api'
import { translateMessage, validationKey } from '@/shared/config'

const currentPasswordSchema = z.object({
  currentPassword: z.string().min(1, validationKey('enterPassword')),
})

type CurrentPasswordValues = z.infer<typeof currentPasswordSchema>

interface CurrentPasswordFormProps {
  username: string
  intro: string
  submitLabel: string
  failure: string
  onSubmit(currentPassword: string): Promise<void>
  onCancel(): void
}

export function CurrentPasswordForm({
  username,
  intro,
  submitLabel,
  failure,
  onSubmit,
  onCancel,
}: CurrentPasswordFormProps) {
  const { t } = useTranslation()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CurrentPasswordValues>({
    resolver: zodResolver(currentPasswordSchema),
    defaultValues: { currentPassword: '' },
  })

  const submit = handleSubmit(async ({ currentPassword }) => {
    try {
      await onSubmit(currentPassword)
    } catch (error) {
      setError(
        apiErrorCode(error) === 'wrong_password' ? 'currentPassword' : 'root',
        { message: apiErrorText(error, t, failure) },
        { shouldFocus: true },
      )
    }
  })

  return (
    <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
      <p className="text-sm text-muted-foreground">{intro}</p>
      <input type="text" autoComplete="username" value={username} readOnly hidden />
      <Field
        label={t('account.password.current')}
        error={translateMessage(t, errors.currentPassword?.message)}
      >
        <Input
          {...register('currentPassword')}
          type="password"
          autoComplete="current-password"
          autoFocus
        />
      </Field>
      {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
      <div className="flex items-center gap-2">
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
        <Button variant="ghost" disabled={isSubmitting} onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  )
}
