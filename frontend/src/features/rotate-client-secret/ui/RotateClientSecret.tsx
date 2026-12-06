import { useMutation, useQueryClient } from '@tanstack/react-query'
import { clientQueryKey, rotateClientSecret } from '@/entities/client'
import { ConfirmAction, SecretReveal } from '@/shared/ui'

interface RotateClientSecretProps {
  realm: string
  clientId: string
}

export function RotateClientSecret({ realm, clientId }: RotateClientSecretProps) {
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
      <p className="text-sm text-muted-foreground">
        A new secret replaces the current one at once and revokes every token
        this client has received. Services still using the old secret stop
        getting tokens.
      </p>
      {rotate.data ? (
        <SecretReveal secret={rotate.data} />
      ) : (
        <ConfirmAction
          label="Generate a new secret"
          question="Replace the current secret?"
          failure="Could not generate a secret."
          status={rotate}
          onConfirm={() => rotate.mutate()}
        />
      )}
    </div>
  )
}
