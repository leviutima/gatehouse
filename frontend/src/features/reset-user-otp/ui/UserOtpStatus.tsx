import { Badge } from '@leviutima/ds'
import { ShieldCheck, ShieldOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ConfirmAction, WithTip } from '@/shared/ui'
import { useResetUserOtp } from '../api/use-reset-user-otp/use-reset-user-otp.ts'

interface UserOtpStatusProps {
  realm: string
  userId: string
  configured: boolean
  required: boolean
}

export function UserOtpStatus({ realm, userId, configured, required }: UserOtpStatusProps) {
  const { t } = useTranslation()
  const reset = useResetUserOtp(realm, userId)
  const Icon = configured ? ShieldCheck : ShieldOff

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 text-sm">
          <p className="flex items-center gap-2 font-medium text-foreground">
            {t('users.mfa.authenticator')}
            <Badge variant={configured ? 'solid' : 'outline'}>
              {configured ? t('users.mfa.configured') : t('users.mfa.notConfigured')}
            </Badge>
          </p>
          <p className="text-muted-foreground">
            {configured
              ? t('users.mfa.configuredBody')
              : required
                ? t('users.mfa.requiredBody')
                : t('users.mfa.optionalBody')}
          </p>
        </div>
      </div>
      {configured && (
        <WithTip label={t('users.mfa.reset')} tip={t('tips.user.resetOtp')}>
          <ConfirmAction
            label={t('users.mfa.reset')}
            question={t('users.mfa.resetQuestion')}
            failure={t('users.mfa.resetFailed')}
            status={reset}
            onConfirm={() => reset.mutate()}
          />
        </WithTip>
      )}
    </div>
  )
}
