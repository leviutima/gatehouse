import { useMutation, useQueryClient } from '@tanstack/react-query'
import { rotateSigningKey, signingKeysQueryKey } from '@/entities/signing-key'

export function useRotateSigningKey(realm: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => rotateSigningKey(realm),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: signingKeysQueryKey(realm) }),
  })
}
