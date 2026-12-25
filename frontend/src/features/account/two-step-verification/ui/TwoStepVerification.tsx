import { Badge, Button } from '@leviutima/ds'
import { useQueryClient } from '@tanstack/react-query'
import { ShieldCheck, ShieldOff } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  accountQueryKey,
  removeOwnOtp,
  renewRecoveryCodes,
  startOtpSetup,
} from '@/entities/account'
import type { Account, OtpSetup } from '@/entities/account'
import { ConfirmCodeForm } from './ConfirmCodeForm.tsx'
import { CurrentPasswordForm } from './CurrentPasswordForm.tsx'
import { RecoveryCodes } from './RecoveryCodes.tsx'

type Step =
  | { kind: 'idle' }
  | { kind: 'turning_on' }
  | { kind: 'turning_off' }
  | { kind: 'renewing_codes' }
  | { kind: 'scanning'; setup: OtpSetup }
  | { kind: 'saving_codes'; codes: string[] }

interface TwoStepVerificationProps {
  realm: string
  account: Account
}

export function TwoStepVerification({ realm, account }: TwoStepVerificationProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const refresh = () => queryClient.invalidateQueries({ queryKey: accountQueryKey(realm), exact: true })
  const cancel = () => setStep({ kind: 'idle' })

  switch (step.kind) {
    case 'idle':
      return (
        <Status
          account={account}
          onTurnOn={() => setStep({ kind: 'turning_on' })}
          onTurnOff={() => setStep({ kind: 'turning_off' })}
          onRenewCodes={() => setStep({ kind: 'renewing_codes' })}
        />
      )
    case 'turning_on':
      return (
        <CurrentPasswordForm
          username={account.username}
          intro={t('account.mfa.turnOnIntro')}
          submitLabel={t('account.mfa.continue')}
          failure={t('account.mfa.turnOnFailed')}
          onCancel={cancel}
          onSubmit={async (currentPassword) =>
            setStep({ kind: 'scanning', setup: await startOtpSetup(realm, currentPassword) })
          }
        />
      )
    case 'turning_off':
      return (
        <CurrentPasswordForm
          username={account.username}
          intro={t('account.mfa.turnOffIntro')}
          submitLabel={t('account.mfa.turnOff')}
          failure={t('account.mfa.turnOffFailed')}
          onCancel={cancel}
          onSubmit={async (currentPassword) => {
            await removeOwnOtp(realm, currentPassword)
            await refresh()
            cancel()
          }}
        />
      )
    case 'renewing_codes':
      return (
        <CurrentPasswordForm
          username={account.username}
          intro={t('account.mfa.renewIntro')}
          submitLabel={t('account.mfa.renew')}
          failure={t('account.mfa.renewFailed')}
          onCancel={cancel}
          onSubmit={async (currentPassword) => {
            setStep({
              kind: 'saving_codes',
              codes: await renewRecoveryCodes(realm, currentPassword),
            })
            void refresh()
          }}
        />
      )
    case 'scanning':
      return (
        <ConfirmCodeForm
          realm={realm}
          setup={step.setup}
          onCancel={cancel}
          onConfirmed={(codes) => {
            setStep({ kind: 'saving_codes', codes })
            void refresh()
          }}
        />
      )
    case 'saving_codes':
      return <RecoveryCodes codes={step.codes} onDone={cancel} />
  }
}

interface StatusProps {
  account: Account
  onTurnOn(): void
  onTurnOff(): void
  onRenewCodes(): void
}

function Status({ account, onTurnOn, onTurnOff, onRenewCodes }: StatusProps) {
  const { t } = useTranslation()
  const { otpConfigured, otpRequired, recoveryCodesLeft } = account
  const Icon = otpConfigured ? ShieldCheck : ShieldOff

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 text-sm">
          <p className="flex items-center gap-2 font-medium text-foreground">
            {t('account.mfa.authenticator')}
            <Badge variant={otpConfigured ? 'solid' : 'outline'}>
              {otpConfigured ? t('account.mfa.on') : t('account.mfa.off')}
            </Badge>
          </p>
          <p className="text-muted-foreground">
            {otpConfigured ? t('account.mfa.onBody') : t('account.mfa.offBody')}
            {otpRequired && ` ${t('account.mfa.required')}`}
          </p>
          {otpConfigured && (
            <p className="text-muted-foreground">
              {t('account.mfa.codesLeft', { count: recoveryCodesLeft })}
            </p>
          )}
        </div>
      </div>
      {!otpConfigured && (
        <Button variant="secondary" size="sm" onClick={onTurnOn}>
          {t('account.mfa.turnOn')}
        </Button>
      )}
      {otpConfigured && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onRenewCodes}>
            {t('account.mfa.renew')}
          </Button>
          {!otpRequired && (
            <Button variant="secondary" size="sm" onClick={onTurnOff}>
              {t('account.mfa.turnOff')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
