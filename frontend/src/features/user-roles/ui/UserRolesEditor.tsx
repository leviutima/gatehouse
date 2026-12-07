import { Alert, Button, Select } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  assignUserRole,
  unassignUserRole,
  userRolesQueryKey,
  useRolesQuery,
  useUserRolesQuery,
} from '@/entities/role'
import type { RoleScope } from '@/entities/role'
import { apiErrorCode, apiErrorText } from '@/shared/api'

interface UserRolesEditorProps {
  scope: RoleScope
  userId: string
}

export function UserRolesEditor({ scope, userId }: UserRolesEditorProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const available = useRolesQuery(scope)
  const assigned = useUserRolesQuery(scope, userId)
  const [picked, setPicked] = useState('')

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: userRolesQueryKey(scope, userId) })
  const assign = useMutation({
    mutationFn: (roleName: string) => assignUserRole(scope, userId, roleName),
    onSuccess: () => {
      setPicked('')
      return refresh()
    },
  })
  const unassign = useMutation({
    mutationFn: (roleName: string) => unassignUserRole(scope, userId, roleName),
    onSuccess: refresh,
  })

  if (!available.data || !assigned.data) {
    return (
      <p className="text-sm text-muted-foreground">
        {available.isError || assigned.isError
          ? t('users.roles.loadFailed')
          : t('users.roles.loading')}
      </p>
    )
  }

  const assignedNames = new Set(assigned.data.map(({ name }) => name))
  const assignable = available.data.filter(({ name }) => !assignedNames.has(name))
  const error = assign.error ?? unassign.error
  const failure =
    apiErrorCode(error) === 'last_realm_admin'
      ? t('users.roles.lastAdmin')
      : apiErrorText(error, t, t('users.roles.failed'))

  return (
    <div className="flex flex-col gap-3">
      {assigned.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('users.roles.none')}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {assigned.data.map((role) => (
            <li
              key={role.id}
              className="flex items-center gap-1 rounded border border-border py-0.5 pr-1 pl-2 font-mono text-sm"
            >
              {role.name}
              <Button
                variant="ghost"
                size="sm"
                aria-label={t('users.roles.remove', { role: role.name })}
                disabled={unassign.isPending}
                onClick={() => {
                  assign.reset()
                  unassign.mutate(role.name)
                }}
              >
                ×
              </Button>
            </li>
          ))}
        </ul>
      )}
      {assignable.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="w-60">
            <Select
              aria-label={t('users.roles.pick')}
              value={picked}
              onChange={(event) => setPicked(event.target.value)}
            >
              <option value="">{t('users.roles.choose')}</option>
              {assignable.map((role) => (
                <option key={role.id} value={role.name}>
                  {role.name}
                </option>
              ))}
            </Select>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={!picked}
            loading={assign.isPending}
            onClick={() => {
              unassign.reset()
              assign.mutate(picked)
            }}
          >
            {t('users.roles.assign')}
          </Button>
        </div>
      )}
      {error && <Alert tone="error">{failure}</Alert>}
    </div>
  )
}
