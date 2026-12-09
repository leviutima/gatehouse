import { useMutation, useQueryClient } from '@tanstack/react-query'
import { revokeSigningKey, signingKeysQueryKey } from '@/entities/signing-key'

export function useRevokeSigningKey(realm: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (kid: string) => revokeSigningKey(realm, kid),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: signingKeysQueryKey(realm) }),
  })
}
