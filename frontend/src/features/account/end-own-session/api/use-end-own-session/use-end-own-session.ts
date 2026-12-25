import { useMutation, useQueryClient } from '@tanstack/react-query'
import { endOtherSessions, endOwnSession, ownSessionsQueryKey } from '@/entities/user-session'

export function useEndOwnSession(realm: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (sessionId: string) => endOwnSession(realm, sessionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ownSessionsQueryKey(realm) }),
  })
}

export function useEndOtherSessions(realm: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => endOtherSessions(realm),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ownSessionsQueryKey(realm) }),
  })
}
