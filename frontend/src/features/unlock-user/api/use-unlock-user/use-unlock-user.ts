import { useMutation, useQueryClient } from '@tanstack/react-query'
import { unlockUser, userQueryKey, usersQueryKey } from '@/entities/user'

export function useUnlockUser(realm: string, userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => unlockUser(realm, userId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: userQueryKey(realm, userId) }),
        queryClient.invalidateQueries({ queryKey: [...usersQueryKey(realm), 'page'] }),
      ]),
  })
}
