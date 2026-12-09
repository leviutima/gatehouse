import { useMutation, useQueryClient } from '@tanstack/react-query'
import { endAllUserSessions, endUserSession, userSessionsQueryKey } from '@/entities/user-session'

export function useEndUserSession(realm: string, userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (sessionId: string) => endUserSession(realm, userId, sessionId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: userSessionsQueryKey(realm, userId) }),
  })
}

export function useEndAllUserSessions(realm: string, userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => endAllUserSessions(realm, userId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: userSessionsQueryKey(realm, userId) }),
  })
}
