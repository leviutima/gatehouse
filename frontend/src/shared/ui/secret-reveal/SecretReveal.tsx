import { Alert } from '@leviutima/ds'
import { useTranslation } from 'react-i18next'
import { CopyButton } from '../copy-button/CopyButton.tsx'

interface SecretRevealProps {
  secret: string
}

export function SecretReveal({ secret }: SecretRevealProps) {
  const { t } = useTranslation()
  return (
    <Alert title={t('common.secret.title')}>
      <p className="mb-3">{t('common.secret.body')}</p>
      <div className="flex items-center gap-1">
        <code className="rounded border border-border bg-background px-2 py-1 font-mono text-sm break-all">
          {secret}
        </code>
        <CopyButton value={secret} label={t('common.secret.copy')} />
      </div>
    </Alert>
  )
}
