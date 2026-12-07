import { useQuery } from '@tanstack/react-query'
import { listSigningKeys } from '../signing-key-api/signing-key-api.ts'

export function signingKeysQueryKey(realm: string) {
  return ['realms', realm, 'signing-keys'] as const
}

export function useSigningKeysQuery(realm: string) {
  return useQuery({
    queryKey: signingKeysQueryKey(realm),
    queryFn: () => listSigningKeys(realm),
  })
}
