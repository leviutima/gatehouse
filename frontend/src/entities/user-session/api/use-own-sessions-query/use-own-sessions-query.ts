import { useQuery } from '@tanstack/react-query'
import { listOwnSessions } from '../own-session-api/own-session-api.ts'

export function ownSessionsQueryKey(realm: string) {
  return ['account', realm, 'sessions'] as const
}

export function useOwnSessionsQuery(realm: string) {
  return useQuery({
    queryKey: ownSessionsQueryKey(realm),
    queryFn: () => listOwnSessions(realm),
  })
}
