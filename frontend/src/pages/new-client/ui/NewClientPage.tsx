import { buttonVariants } from '@leviutima/ds'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import type { CreatedClient } from '@/entities/client'
import { CreateClientForm } from '@/features/client-settings'
import { PageHeader, SecretReveal } from '@/shared/ui'

interface NewClientPageProps {
  realm: string
}

export function NewClientPage({ realm }: NewClientPageProps) {
  const { t } = useTranslation()
  const [created, setCreated] = useState<CreatedClient | null>(null)

  if (created) {
    return (
      <>
        <PageHeader
          title={
            <Trans
              i18nKey="clients.create.created"
              values={{ clientId: created.clientId }}
              components={{ code: <span className="font-mono" /> }}
            />
          }
          actions={
            <Link
              to="/realms/$realm/clients/$clientId"
              params={{ realm, clientId: created.clientId }}
              className={buttonVariants({ size: 'sm' })}
            >
              {t('clients.create.open')}
            </Link>
          }
        />
        <div className="max-w-2xl">
          {created.secret ? (
            <SecretReveal secret={created.secret} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('clients.create.publicNoSecret')}
            </p>
          )}
        </div>
      </>
    )
  }
  return (
    <>
      <PageHeader title={t('clients.create.title')} />
      <CreateClientForm realm={realm} onCreated={setCreated} />
    </>
  )
}
