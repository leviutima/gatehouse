import { Alert, Badge, Button } from '@leviutima/ds'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Account } from '@/entities/account'
import { ChangeEmailForm } from './ChangeEmailForm.tsx'

type Step = { kind: 'idle' } | { kind: 'editing' } | { kind: 'sent'; to: string }

interface ChangeEmailProps {
  realm: string
  account: Account
}

export function ChangeEmail({ realm, account }: ChangeEmailProps) {
  const { t } = useTranslation()
  const [step, setStep] = useState<Step>({ kind: 'idle' })

  if (step.kind === 'editing') {
    return (
      <ChangeEmailForm
        realm={realm}
        account={account}
        onSent={(to) => setStep({ kind: 'sent', to })}
        onCancel={() => setStep({ kind: 'idle' })}
      />
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
            <span className="break-all">{account.email}</span>
            <Badge variant={account.emailVerified ? 'solid' : 'outline'}>
              {account.emailVerified ? t('users.about.verified') : t('users.about.notVerified')}
            </Badge>
          </p>
          {!account.canChangeEmail && (
            <p className="text-muted-foreground">{t('account.email.unavailable')}</p>
          )}
        </div>
        {account.canChangeEmail && (
          <Button variant="secondary" size="sm" onClick={() => setStep({ kind: 'editing' })}>
            {account.emailVerified ? t('account.email.change') : t('account.email.changeOrVerify')}
          </Button>
        )}
      </div>
      {step.kind === 'sent' && (
        <Alert tone="info" title={t('account.email.sentTitle')}>
          {t('account.email.sentBody', { email: step.to })}
        </Alert>
      )}
    </div>
  )
}
