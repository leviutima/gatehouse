import { useQuery } from '@tanstack/react-query'
import { listUserSessions } from '../user-session-api/user-session-api.ts'

export function userSessionsQueryKey(realm: string, userId: string) {
  return ['realms', realm, 'users', userId, 'sessions'] as const
}

export function useUserSessionsQuery(realm: string, userId: string) {
  return useQuery({
    queryKey: userSessionsQueryKey(realm, userId),
    queryFn: () => listUserSessions(realm, userId),
  })
}
