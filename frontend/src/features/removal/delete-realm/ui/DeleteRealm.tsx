import { Alert, Button, Input } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { deleteRealm, realmQueryKey, realmsQueryKey } from '@/entities/realm'
import { apiErrorText } from '@/shared/api'

interface DeleteRealmProps {
  realm: string
  onDeleted(): void
}

export function DeleteRealm({ realm, onDeleted }: DeleteRealmProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [typed, setTyped] = useState('')
  const remove = useMutation({
    mutationFn: () => deleteRealm(realm),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: realmQueryKey(realm) })
      await queryClient.invalidateQueries({ queryKey: realmsQueryKey, exact: true })
      onDeleted()
    },
  })

  return (
    <form
      className="flex max-w-md flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        remove.mutate()
      }}
    >
      <p className="text-sm text-muted-foreground">{t('realms.delete.body')}</p>
      <label className="flex flex-col gap-1.5 text-sm">
        <span>{t('realms.delete.typeName', { realm })}</span>
        <Input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
        />
      </label>
      {remove.isError && (
        <Alert tone="error">{apiErrorText(remove.error, t, t('realms.delete.failed'))}</Alert>
      )}
      <div>
        <Button
          type="submit"
          variant="secondary"
          loading={remove.isPending}
          disabled={typed !== realm}
        >
          {t('realms.delete.action')}
        </Button>
      </div>
    </form>
  )
}
