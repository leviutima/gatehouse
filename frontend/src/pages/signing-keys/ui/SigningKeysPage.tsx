import { useTranslation } from 'react-i18next'
import { RotateSigningKeyButton } from '@/features/rotate-signing-key'
import { PageHeader } from '@/shared/ui'
import { SigningKeysTable } from '@/widgets/signing-keys-table'

export function SigningKeysPage({ realm }: { realm: string }) {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader
        title={t('keys.page.title')}
        description={t('keys.page.description')}
        actions={<RotateSigningKeyButton realm={realm} />}
      />
      <SigningKeysTable realm={realm} />
    </>
  )
}
