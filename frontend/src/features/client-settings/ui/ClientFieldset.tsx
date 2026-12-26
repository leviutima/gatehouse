import { Checkbox, Input, Radio, Switch, Textarea } from '@leviutima/ds'
import { useId } from 'react'
import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { grantTypes } from '@/entities/client'
import { translateMessage } from '@/shared/config'
import { InfoTip, SettingField, SettingsSection, WithTip } from '@/shared/ui'
import type { ClientFormValues } from '../model/client-form-schema/client-form.schema.ts'

interface ClientFieldsetProps {
  mode: 'create' | 'edit'
  register: UseFormRegister<ClientFormValues>
  errors: FieldErrors<ClientFormValues>
  type: ClientFormValues['type']
}

export function ClientFieldset({
  mode,
  register,
  errors,
  type,
}: ClientFieldsetProps) {
  const { t } = useTranslation()
  const typeLegendId = useId()
  const dpopHintId = useId()
  const nativeLoginHintId = useId()

  return (
    <>
      <SettingsSection
        tourId="client-identity"
        title={t('clients.form.identityTitle')}
        description={t('clients.form.identityDescription')}
      >
        <div className="flex max-w-xl flex-col gap-4">
          <SettingField
            label={t('clients.form.clientId')}
            tip={t('tips.client.clientId')}
            hint={
              mode === 'edit'
                ? t('clients.form.clientIdHintEdit')
                : t('clients.form.clientIdHintCreate')
            }
            error={translateMessage(t, errors.clientId?.message)}
            required
          >
            <Input
              {...register('clientId')}
              readOnly={mode === 'edit'}
              autoComplete="off"
              placeholder="billing"
              className="font-mono"
            />
          </SettingField>
          <SettingField
            label={t('clients.form.name')}
            tip={t('tips.client.name')}
            error={translateMessage(t, errors.name?.message)}
            required
          >
            <Input
              {...register('name')}
              autoComplete="off"
              placeholder={t('clients.form.namePlaceholder')}
            />
          </SettingField>
          <fieldset aria-labelledby={typeLegendId} className="flex flex-col gap-2">
            <legend className="mb-2 flex items-center gap-1 text-sm font-medium">
              <span id={typeLegendId}>{t('clients.form.type')}</span>
              <InfoTip label={t('clients.form.type')}>{t('tips.client.type')}</InfoTip>
            </legend>
            {mode === 'create' ? (
              <>
                <Radio
                  {...register('type')}
                  value="CONFIDENTIAL"
                  label={t('clients.form.typeConfidential')}
                />
                <Radio
                  {...register('type')}
                  value="PUBLIC"
                  label={t('clients.form.typePublic')}
                />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t('clients.form.typeFixed', { type: t(`clients.types.${type}`) })}
              </p>
            )}
          </fieldset>
        </div>
      </SettingsSection>

      <SettingsSection
        tourId="client-grants"
        title={t('clients.form.grantsTitle')}
        description={t('clients.form.grantsDescription')}
      >
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">{t('clients.form.grantsTitle')}</legend>
          {grantTypes.map((grant) => {
            const label = t(`clients.form.grants.${grant}.label`)
            return (
              <div key={grant}>
                <WithTip label={label} tip={t(`tips.client.grants.${grant}`)}>
                  <Checkbox {...register('grantTypes')} value={grant} label={label} />
                </WithTip>
                <p className="ml-6 text-xs text-muted-foreground">
                  {t(`clients.form.grants.${grant}.hint`)}
                </p>
              </div>
            )
          })}
          {errors.grantTypes && (
            <p className="text-xs text-foreground" role="alert">
              {translateMessage(t, errors.grantTypes.message)}
            </p>
          )}
        </fieldset>
      </SettingsSection>

      <SettingsSection
        tourId="client-urls"
        title={t('clients.form.urlsTitle')}
        description={t('clients.form.urlsDescription')}
      >
        <div className="flex max-w-xl flex-col gap-4">
          <SettingField
            label={t('clients.form.redirectUris')}
            tip={t('tips.client.redirectUris')}
            hint={t('clients.form.redirectUrisHint')}
          >
            <Textarea {...register('redirectUris')} rows={3} className="font-mono text-sm" />
          </SettingField>
          <SettingField
            label={t('clients.form.postLogoutRedirectUris')}
            tip={t('tips.client.postLogoutRedirectUris')}
          >
            <Textarea
              {...register('postLogoutRedirectUris')}
              rows={2}
              className="font-mono text-sm"
            />
          </SettingField>
          <SettingField
            label={t('clients.form.webOrigins')}
            tip={t('tips.client.webOrigins')}
            hint={t('clients.form.webOriginsHint')}
          >
            <Textarea {...register('webOrigins')} rows={2} className="font-mono text-sm" />
          </SettingField>
        </div>
      </SettingsSection>

      <SettingsSection
        title={t('clients.form.bindingTitle')}
        description={t('clients.form.bindingDescription')}
      >
        <div className="flex max-w-xl flex-col gap-1">
          <WithTip label={t('clients.form.requireDpop')} tip={t('tips.client.requireDpop')}>
            <Switch
              {...register('requireDpop')}
              label={t('clients.form.requireDpop')}
              aria-describedby={dpopHintId}
            />
          </WithTip>
          <p id={dpopHintId} className="ml-10 text-xs text-muted-foreground">
            {t('clients.form.requireDpopHelp')}
          </p>
        </div>
      </SettingsSection>

      <SettingsSection
        title={t('clients.form.nativeTitle')}
        description={t('clients.form.nativeDescription')}
      >
        <div className="flex max-w-xl flex-col gap-1">
          <WithTip label={t('clients.form.nativeLogin')} tip={t('tips.client.nativeLogin')}>
            <Switch
              {...register('nativeLogin')}
              label={t('clients.form.nativeLogin')}
              aria-describedby={nativeLoginHintId}
            />
          </WithTip>
          <p id={nativeLoginHintId} className="ml-10 text-xs text-muted-foreground">
            {t('clients.form.nativeLoginHelp')}
          </p>
        </div>
      </SettingsSection>

      {mode === 'edit' && (
        <SettingsSection
          title={t('clients.form.statusTitle')}
          description={t('clients.form.statusDescription')}
        >
          <WithTip label={t('clients.form.enabled')} tip={t('tips.client.enabled')}>
            <Switch {...register('enabled')} label={t('clients.form.enabled')} />
          </WithTip>
        </SettingsSection>
      )}
    </>
  )
}
