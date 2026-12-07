import { useTranslation } from 'react-i18next'
import type { RoleScope } from '@/entities/role'
import { ConfirmAction } from '@/shared/ui'
import { useDeleteRole } from '../api/use-delete-role/use-delete-role.ts'

interface DeleteRoleButtonProps {
  scope: RoleScope
  roleName: string
}

export function DeleteRoleButton({ scope, roleName }: DeleteRoleButtonProps) {
  const { t } = useTranslation()
  const deleteRole = useDeleteRole(scope)
  return (
    <ConfirmAction
      label={t('roles.table.delete')}
      question={t('roles.table.deleteQuestion', { role: roleName })}
      failure={t('roles.table.deleteFailed')}
      status={deleteRole}
      onConfirm={() => deleteRole.mutate(roleName)}
    />
  )
}
