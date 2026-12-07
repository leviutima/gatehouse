import { useMutation, useQueryClient } from '@tanstack/react-query'
import { resetUserOtp, userQueryKey, usersQueryKey } from '@/entities/user'

export function useResetUserOtp(realm: string, userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => resetUserOtp(realm, userId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: userQueryKey(realm, userId) }),
        queryClient.invalidateQueries({ queryKey: [...usersQueryKey(realm), 'page'] }),
      ]),
  })
}
