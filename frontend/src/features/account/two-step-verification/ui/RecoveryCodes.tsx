import { Alert, Button } from '@leviutima/ds'
import { useTranslation } from 'react-i18next'
import { CopyButton } from '@/shared/ui'

interface RecoveryCodesProps {
  codes: string[]
  onDone(): void
}

export function RecoveryCodes({ codes, onDone }: RecoveryCodesProps) {
  const { t } = useTranslation()
  return (
    <div className="flex max-w-md flex-col gap-4">
      <Alert title={t('account.mfa.codesTitle')}>{t('account.mfa.codesBody')}</Alert>
      <div className="flex items-start justify-between gap-2 rounded-md border border-border bg-subtle p-3">
        <ul className="grid flex-1 grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-sm">
          {codes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        <CopyButton value={codes.join('\n')} label={t('account.mfa.copyCodes')} />
      </div>
      <div>
        <Button onClick={onDone}>{t('account.mfa.codesSaved')}</Button>
      </div>
    </div>
  )
}
