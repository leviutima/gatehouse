import { useQuery } from '@tanstack/react-query'
import { getAccount } from '../account-api/account-api.ts'

export function accountQueryKey(realm: string) {
  return ['account', realm] as const
}

export function useAccountQuery(realm: string) {
  return useQuery({
    queryKey: accountQueryKey(realm),
    queryFn: () => getAccount(realm),
  })
}
