import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Input } from '@leviutima/ds'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { setUserPassword } from '@/entities/user'
import { apiErrorCode, apiErrorText } from '@/shared/api'
import { translateMessage, validationKey } from '@/shared/config'
import { SettingField } from '@/shared/ui'

const passwordSchema = z.object({
  password: z.string().min(1, validationKey('enterPassword')),
})

type PasswordValues = z.infer<typeof passwordSchema>

interface SetUserPasswordFormProps {
  realm: string
  userId: string
}

export function SetUserPasswordForm({ realm, userId }: SetUserPasswordFormProps) {
  const { t } = useTranslation()
  const save = useMutation({
    mutationFn: ({ password }: PasswordValues) =>
      setUserPassword(realm, userId, password),
  })
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
      reset({ password: '' })
    } catch (error) {
      const message = apiErrorText(error, t, t('users.password.failed'))
      if (apiErrorCode(error) === 'weak_password') {
        setError('password', { message })
        return
      }
      setError('root', { message })
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-md flex-col gap-3">
      <div className="flex items-start gap-3">
        <SettingField
          label={t('users.password.label')}
          tip={t('tips.user.setPassword')}
          error={translateMessage(t, errors.password?.message)}
          className="flex-1"
        >
          <Input {...register('password')} type="password" autoComplete="new-password" />
        </SettingField>
        <Button type="submit" variant="secondary" loading={isSubmitting} className="mt-6">
          {t('users.password.submit')}
        </Button>
      </div>
      {save.isSuccess && (
        <p className="text-sm text-muted-foreground" role="status">
          {t('users.password.changed')}
        </p>
      )}
      {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
    </form>
  )
}
