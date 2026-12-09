import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Input } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { createUser, usersQueryKey } from '@/entities/user'
import type { User } from '@/entities/user'
import { apiErrorCode, apiErrorText } from '@/shared/api'
import { translateMessage } from '@/shared/config'
import { SettingField } from '@/shared/ui'
import { createUserSchema } from '../model/create-user-schema/create-user.schema.ts'
import type { CreateUserValues } from '../model/create-user-schema/create-user.schema.ts'

interface CreateUserFormProps {
  realm: string
  askUsername: boolean
  onCreated(user: User): void
}

export function CreateUserForm({ realm, askUsername, onCreated }: CreateUserFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const create = useMutation({
    mutationFn: ({ username, email, password }: CreateUserValues) =>
      createUser(realm, {
        username: askUsername ? username : undefined,
        email,
        password,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersQueryKey(realm) }),
  })
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { username: '', email: '', password: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      onCreated(await create.mutateAsync(values))
    } catch (error) {
      const message = apiErrorText(error, t, t('users.create.failed'))
      switch (apiErrorCode(error)) {
        case 'username_required':
        case 'invalid_username':
          setError('username', { message })
          break
        case 'weak_password':
          setError('password', { message })
          break
        default:
          setError('root', { message })
      }
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-md flex-col gap-4">
      {askUsername && (
        <SettingField
          label={t('users.create.username')}
          tip={t('tips.user.username')}
          error={translateMessage(t, errors.username?.message)}
          required
        >
          <Input {...register('username')} autoComplete="off" />
        </SettingField>
      )}
      <SettingField
        label={t('users.create.email')}
        tip={t('tips.user.email')}
        error={translateMessage(t, errors.email?.message)}
        required
      >
        <Input {...register('email')} type="email" autoComplete="off" />
      </SettingField>
      <SettingField
        label={t('users.create.password')}
        tip={t('tips.user.password')}
        error={translateMessage(t, errors.password?.message)}
        required
      >
        <Input {...register('password')} type="password" autoComplete="new-password" />
      </SettingField>
      {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
      <div>
        <Button type="submit" loading={isSubmitting}>
          {t('users.create.submit')}
        </Button>
      </div>
    </form>
  )
}
