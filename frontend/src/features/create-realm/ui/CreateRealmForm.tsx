import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Checkbox, Input, Select } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { createRealm, realmsQueryKey } from '@/entities/realm'
import type { LoginIdentifier, Realm } from '@/entities/realm'
import { apiErrorCode, apiErrorText } from '@/shared/api'
import { translateMessage } from '@/shared/config'
import { FormFooter, SettingField, SettingsSection, WithTip } from '@/shared/ui'
import {
  createRealmSchema,
  emptyRealmForm,
  toNewRealm,
} from '../model/create-realm-schema/create-realm.schema.ts'
import type { CreateRealmValues } from '../model/create-realm-schema/create-realm.schema.ts'

interface CreateRealmFormProps {
  onCreated(realm: Realm): void
}

const identifierOrder = ['USERNAME_OR_EMAIL', 'USERNAME', 'EMAIL'] satisfies readonly LoginIdentifier[]

export function CreateRealmForm({ onCreated }: CreateRealmFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const create = useMutation({
    mutationFn: (values: CreateRealmValues) => createRealm(toNewRealm(values)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: realmsQueryKey, exact: true }),
  })
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateRealmValues>({
    resolver: zodResolver(createRealmSchema),
    defaultValues: emptyRealmForm,
  })
  const [withAdmin, loginIdentifier] = useWatch({
    control,
    name: ['withAdmin', 'loginIdentifier'],
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      onCreated(await create.mutateAsync(values))
    } catch (error) {
      const message = apiErrorText(error, t, t('realms.create.failed'))
      switch (apiErrorCode(error)) {
        case 'realm_already_exists':
          setError('name', { message })
          break
        case 'weak_password':
          setError('adminPassword', { message })
          break
        case 'invalid_username':
          setError('adminUsername', { message })
          break
        default:
          setError('root', { message })
      }
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate>
      <SettingsSection
        title={t('realms.create.realmTitle')}
        description={t('realms.create.realmDescription')}
      >
        <div className="flex max-w-xl flex-col gap-4">
          <SettingField
            label={t('realms.create.name')}
            tip={t('tips.realm.name')}
            hint={t('realms.create.nameHint')}
            error={translateMessage(t, errors.name?.message)}
            required
          >
            <Input {...register('name')} autoComplete="off" placeholder="shop" className="font-mono" />
          </SettingField>
          <SettingField
            label={t('realms.create.displayName')}
            tip={t('tips.realm.displayName')}
            error={translateMessage(t, errors.displayName?.message)}
            required
          >
            <Input {...register('displayName')} autoComplete="off" placeholder="Shop" />
          </SettingField>
          <SettingField
            label={t('realms.create.loginIdentifier')}
            tip={t('tips.realm.loginIdentifier')}
            hint={t('realms.create.loginIdentifierHint')}
          >
            <Select {...register('loginIdentifier')}>
              {identifierOrder.map((identifier) => (
                <option key={identifier} value={identifier}>
                  {t(`realms.loginIdentifiers.${identifier}`)}
                </option>
              ))}
            </Select>
          </SettingField>
        </div>
      </SettingsSection>
      <SettingsSection
        title={t('realms.create.adminTitle')}
        description={t('realms.create.adminDescription')}
      >
        <div className="flex max-w-xl flex-col gap-4">
          <WithTip label={t('realms.create.withAdmin')} tip={t('tips.realm.withAdmin')}>
            <Checkbox {...register('withAdmin')} label={t('realms.create.withAdmin')} />
          </WithTip>
          {withAdmin && (
            <>
              {loginIdentifier !== 'EMAIL' && (
                <SettingField
                  label={t('realms.create.adminUsername')}
                  tip={t('tips.realm.adminUsername')}
                  error={translateMessage(t, errors.adminUsername?.message)}
                  required
                >
                  <Input {...register('adminUsername')} autoComplete="off" />
                </SettingField>
              )}
              <SettingField
                label={t('realms.create.adminEmail')}
                tip={t('tips.realm.adminEmail')}
                error={translateMessage(t, errors.adminEmail?.message)}
                required
              >
                <Input {...register('adminEmail')} type="email" autoComplete="off" />
              </SettingField>
              <SettingField
                label={t('realms.create.adminPassword')}
                tip={t('tips.realm.adminPassword')}
                error={translateMessage(t, errors.adminPassword?.message)}
                required
              >
                <Input {...register('adminPassword')} type="password" autoComplete="new-password" />
              </SettingField>
            </>
          )}
        </div>
      </SettingsSection>
      <FormFooter>
        {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
        <div>
          <Button type="submit" loading={isSubmitting}>
            {t('realms.create.submit')}
          </Button>
        </div>
      </FormFooter>
    </form>
  )
}
