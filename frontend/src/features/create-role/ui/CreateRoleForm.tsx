import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Input } from '@leviutima/ds'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { RoleScope } from '@/entities/role'
import { apiErrorCode, apiErrorText } from '@/shared/api'
import { translateMessage } from '@/shared/config'
import { SettingField } from '@/shared/ui'
import { useCreateRole } from '../api/use-create-role/use-create-role.ts'
import { createRoleSchema } from '../model/create-role-schema/create-role.schema.ts'
import type { CreateRoleValues } from '../model/create-role-schema/create-role.schema.ts'

interface CreateRoleFormProps {
  scope: RoleScope
}

export function CreateRoleForm({ scope }: CreateRoleFormProps) {
  const { t } = useTranslation()
  const createRole = useCreateRole(scope)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateRoleValues>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: { name: '', description: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createRole.mutateAsync(values)
      reset()
    } catch (error) {
      switch (apiErrorCode(error)) {
        case 'role_already_exists':
          setError('name', {
            message:
              scope.clientId === undefined
                ? t('roles.create.existsInRealm')
                : t('roles.create.existsInClient'),
          })
          break
        case 'invalid_role_name':
          setError('name', { message: apiErrorText(error, t, t('roles.create.failed')) })
          break
        default:
          setError('root', { message: apiErrorText(error, t, t('roles.create.failed')) })
      }
    }
  })

  return (
    <form
      data-tour="create-role"
      onSubmit={onSubmit}
      noValidate
      className="mb-6 flex flex-col gap-3"
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-start">
        <SettingField
          label={t('roles.create.name')}
          tip={t('tips.role.name')}
          error={translateMessage(t, errors.name?.message)}
          required
        >
          <Input
            {...register('name')}
            autoComplete="off"
            placeholder="billing:read"
            className="font-mono"
          />
        </SettingField>
        <SettingField
          label={t('roles.create.description')}
          tip={t('tips.role.description')}
          error={translateMessage(t, errors.description?.message)}
        >
          <Input {...register('description')} autoComplete="off" />
        </SettingField>
        <Button type="submit" loading={isSubmitting} className="sm:mt-6">
          {t('roles.create.submit')}
        </Button>
      </div>
      {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
    </form>
  )
}
