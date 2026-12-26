import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Input, Switch } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { realmQueryKey, realmsQueryKey, updateRealm } from '@/entities/realm'
import type { Realm, RealmSettings } from '@/entities/realm'
import { apiErrorCode, apiErrorMessage, apiErrorText } from '@/shared/api'
import { translateMessage } from '@/shared/config'
import { formatDuration, minutesToSeconds } from '@/shared/lib/duration'
import { FormFooter, SettingField, SettingsSection, WithTip } from '@/shared/ui'
import {
  keyRotationDaysRange,
  lockoutMinutesRange,
  loginFailuresRange,
  realmSettingsFormSchema,
  realmSettingsFormValues,
  serverFieldError,
  toRealmSettings,
} from '../model/realm-settings-form/realm-settings-form.ts'
import type { RealmSettingsFormValues } from '../model/realm-settings-form/realm-settings-form.ts'

const durations = [
  'accessTokenLifespan',
  'sessionIdleTimeout',
  'sessionMaxLifespan',
] as const

interface RealmSettingsFormProps {
  realm: Realm
}

export function RealmSettingsForm({ realm }: RealmSettingsFormProps) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: (settings: Partial<RealmSettings>) => updateRealm(realm.name, settings),
    onSuccess: (saved) => {
      queryClient.setQueryData(realmQueryKey(realm.name), saved)
      return queryClient.invalidateQueries({ queryKey: realmsQueryKey, exact: true })
    },
  })
  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors, isSubmitting, isDirty, isSubmitSuccessful },
  } = useForm<RealmSettingsFormValues>({
    resolver: zodResolver(realmSettingsFormSchema),
    defaultValues: realmSettingsFormValues(realm),
  })

  const lifespans = useWatch({
    control,
    name: ['accessTokenLifespan', 'sessionIdleTimeout', 'sessionMaxLifespan'],
  })
  const [bruteForceProtected, lockoutMinutes] = useWatch({
    control,
    name: ['bruteForceProtected', 'lockoutMinutes'],
  })
  const lockoutOff = !bruteForceProtected
  const rotationOff = !useWatch({ control, name: 'keyRotationEnabled' })
  const locale = i18n.language

  const onSubmit = handleSubmit(async (values) => {
    try {
      reset(realmSettingsFormValues(await save.mutateAsync(toRealmSettings(values))))
    } catch (error) {
      const fieldError = serverFieldError(apiErrorCode(error), apiErrorMessage(error))
      if (fieldError) {
        setError(fieldError.field, { message: fieldError.message }, { shouldFocus: true })
        return
      }
      setError('root', { message: apiErrorText(error, t, t('realms.settings.failed')) })
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate>
      <SettingsSection
        title={t('realms.settings.generalTitle')}
        description={t('realms.settings.generalDescription')}
      >
        <div className="flex max-w-xl flex-col gap-4">
          <SettingField
            label={t('realms.settings.displayName')}
            tip={t('tips.realm.displayName')}
            error={translateMessage(t, errors.displayName?.message)}
            required
          >
            <Input {...register('displayName')} autoComplete="off" />
          </SettingField>
          <div>
            <WithTip label={t('realms.settings.enabled')} tip={t('tips.realm.enabled')}>
              <Switch {...register('enabled')} label={t('realms.settings.enabled')} />
            </WithTip>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('realms.settings.enabledHelp')}
            </p>
          </div>
        </div>
      </SettingsSection>
      <SettingsSection
        title={t('realms.settings.passwordsTitle')}
        description={t('realms.settings.passwordsDescription')}
      >
        <SettingField
          label={t('realms.settings.passwordMinLength')}
          tip={t('tips.realm.passwordMinLength')}
          hint={t('realms.settings.passwordMinLengthHint')}
          error={translateMessage(t, errors.passwordMinLength?.message)}
        >
          <Input
            {...register('passwordMinLength', { valueAsNumber: true })}
            type="number"
            className="max-w-32"
          />
        </SettingField>
      </SettingsSection>
      <SettingsSection
        tourId="realm-lockout"
        title={t('realms.settings.bruteForceTitle')}
        description={t('realms.settings.bruteForceDescription')}
      >
        <div className="flex max-w-xl flex-col gap-4">
          <div>
            <WithTip label={t('realms.settings.bruteForceTitle')} tip={t('tips.realm.bruteForce')}>
              <Switch
                {...register('bruteForceProtected')}
                label={t('realms.settings.bruteForceEnabled')}
              />
            </WithTip>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('realms.settings.bruteForceHelp')}
            </p>
          </div>
          <SettingField
            label={t('realms.settings.maxLoginFailures')}
            tip={t('tips.realm.maxLoginFailures')}
            hint={t('realms.settings.maxLoginFailuresHint', loginFailuresRange)}
            error={translateMessage(t, errors.maxLoginFailures?.message, loginFailuresRange)}
            disabled={lockoutOff}
          >
            <Input
              {...register('maxLoginFailures', { valueAsNumber: true })}
              type="number"
              min={loginFailuresRange.min}
              max={loginFailuresRange.max}
              disabled={lockoutOff}
              className="max-w-32"
            />
          </SettingField>
          <SettingField
            label={t('realms.settings.lockoutDuration')}
            tip={t('tips.realm.lockoutDuration')}
            hint={[
              t('realms.settings.lockoutDurationHint', lockoutMinutesRange),
              lockoutMinutes >= lockoutMinutesRange.min
                ? formatDuration(minutesToSeconds(lockoutMinutes), locale)
                : '',
            ]
              .filter(Boolean)
              .join(' · ')}
            error={translateMessage(t, errors.lockoutMinutes?.message, lockoutMinutesRange)}
            disabled={lockoutOff}
          >
            <Input
              {...register('lockoutMinutes', { valueAsNumber: true })}
              type="number"
              min={lockoutMinutesRange.min}
              max={lockoutMinutesRange.max}
              disabled={lockoutOff}
              className="max-w-32"
            />
          </SettingField>
        </div>
      </SettingsSection>
      <SettingsSection
        tourId="realm-mfa"
        title={t('realms.settings.mfaTitle')}
        description={t('realms.settings.mfaDescription')}
      >
        <div className="max-w-xl">
          <WithTip label={t('realms.settings.otpRequired')} tip={t('tips.realm.otpRequired')}>
            <Switch {...register('otpRequired')} label={t('realms.settings.otpRequired')} />
          </WithTip>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('realms.settings.otpRequiredHelp')}
          </p>
        </div>
      </SettingsSection>
      <SettingsSection
        title={t('realms.settings.emailVerificationTitle')}
        description={t('realms.settings.emailVerificationDescription')}
      >
        <div className="max-w-xl">
          <WithTip
            label={t('realms.settings.emailVerificationRequired')}
            tip={t('tips.realm.emailVerificationRequired')}
          >
            <Switch
              {...register('emailVerificationRequired')}
              label={t('realms.settings.emailVerificationRequired')}
            />
          </WithTip>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('realms.settings.emailVerificationRequiredHelp')}
          </p>
        </div>
      </SettingsSection>
      <SettingsSection
        title={t('realms.settings.tokensTitle')}
        description={t('realms.settings.tokensDescription')}
      >
        <div className="flex max-w-xl flex-col gap-4">
          {durations.map((name, index) => (
            <SettingField
              key={name}
              label={t(`realms.settings.${name}`)}
              tip={t(`tips.realm.${name}`)}
              hint={[formatDuration(lifespans[index], locale), t(`realms.settings.${name}Hint`)]
                .filter(Boolean)
                .join(' · ')}
              error={translateMessage(t, errors[name]?.message)}
            >
              <Input
                {...register(name, { valueAsNumber: true })}
                type="number"
                className="max-w-32"
              />
            </SettingField>
          ))}
        </div>
      </SettingsSection>
      <SettingsSection
        title={t('realms.settings.keysTitle')}
        description={t('realms.settings.keysDescription')}
      >
        <div className="flex max-w-xl flex-col gap-4">
          <div>
            <WithTip
              label={t('realms.settings.keyRotationEnabled')}
              tip={t('tips.keys.keyRotationEnabled')}
            >
              <Switch
                {...register('keyRotationEnabled')}
                label={t('realms.settings.keyRotationEnabled')}
              />
            </WithTip>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('realms.settings.keyRotationHelp')}
            </p>
          </div>
          <SettingField
            label={t('realms.settings.keyRotationDays')}
            tip={t('tips.keys.keyRotationDays')}
            hint={t('realms.settings.keyRotationDaysHint', keyRotationDaysRange)}
            error={translateMessage(t, errors.keyRotationDays?.message, keyRotationDaysRange)}
            disabled={rotationOff}
          >
            <Input
              {...register('keyRotationDays', { valueAsNumber: true })}
              type="number"
              min={keyRotationDaysRange.min}
              max={keyRotationDaysRange.max}
              disabled={rotationOff}
              className="max-w-32"
            />
          </SettingField>
        </div>
      </SettingsSection>
      <FormFooter>
        {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
        <div className="flex items-center gap-3">
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            {t('common.saveChanges')}
          </Button>
          {isSubmitSuccessful && !isDirty && (
            <span className="text-sm text-muted-foreground" role="status">
              {t('common.saved')}
            </span>
          )}
        </div>
      </FormFooter>
    </form>
  )
}
