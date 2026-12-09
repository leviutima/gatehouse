import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { clientQueryKey, rotateClientSecret } from '@/entities/client'
import { ConfirmAction, SecretReveal } from '@/shared/ui'

interface RotateClientSecretProps {
  realm: string
  clientId: string
}

export function RotateClientSecret({ realm, clientId }: RotateClientSecretProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const rotate = useMutation({
    mutationFn: () => rotateClientSecret(realm, clientId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: clientQueryKey(realm, clientId),
      }),
  })

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">{t('clients.secret.body')}</p>
      {rotate.data ? (
        <SecretReveal secret={rotate.data} />
      ) : (
        <ConfirmAction
          label={t('clients.secret.action')}
          question={t('clients.secret.question')}
          failure={t('clients.secret.failure')}
          status={rotate}
          onConfirm={() => rotate.mutate()}
        />
      )}
    </div>
  )
}
