import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { clientQueryKey, clientsQueryKey, deleteClient } from '@/entities/client'
import { apiErrorText } from '@/shared/api'
import { ConfirmAction } from '@/shared/ui'

interface DeleteClientProps {
  realm: string
  clientId: string
  onDeleted(): void
}

export function DeleteClient({ realm, clientId, onDeleted }: DeleteClientProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const remove = useMutation({
    mutationFn: () => deleteClient(realm, clientId),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: clientQueryKey(realm, clientId) })
      await queryClient.invalidateQueries({ queryKey: clientsQueryKey(realm) })
      onDeleted()
    },
  })

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <p className="max-w-md text-sm text-muted-foreground">{t('clients.delete.body')}</p>
      <ConfirmAction
        label={t('clients.delete.action')}
        question={t('clients.delete.question', { clientId })}
        failure={apiErrorText(remove.error, t, t('clients.delete.failed'))}
        status={remove}
        onConfirm={() => remove.mutate()}
      />
    </div>
  )
}
