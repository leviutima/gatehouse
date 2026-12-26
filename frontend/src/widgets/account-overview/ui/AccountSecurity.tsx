import { CircleAlert, CircleCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Account } from '@/entities/account'
import { Panel } from '@/shared/ui'
import { securityChecks } from '../model/security-checks/security-checks.ts'
import type { SecurityCheckId } from '../model/security-checks/security-checks.ts'

const sections: Record<SecurityCheckId, string> = {
  mfa: '#mfa',
  codes: '#mfa',
  email: '#email',
}

interface AccountSecurityProps {
  account: Account
}

export function AccountSecurity({ account }: AccountSecurityProps) {
  const { t } = useTranslation()
  const checks = securityChecks(account)
  const pending = checks.filter(({ done }) => !done).length

  return (
    <Panel
      title={t('account.security.title')}
      description={
        pending === 0
          ? t('account.security.allDone')
          : t('account.security.pending', { count: pending })
      }
    >
      <ul className="flex flex-col gap-4 text-sm">
        {checks.map(({ id, done }) => {
          const Icon = done ? CircleCheck : CircleAlert
          return (
            <li key={id} className="flex items-start gap-2.5">
              <Icon
                aria-hidden
                strokeWidth={1.75}
                className={`mt-0.5 size-4 shrink-0 ${done ? 'text-muted-foreground' : 'text-foreground'}`}
              />
              <div className="min-w-0">
                <p className={done ? 'text-muted-foreground' : 'font-medium text-foreground'}>
                  {done
                    ? t(`account.security.checks.${id}.done`)
                    : t(`account.security.checks.${id}.todo`)}
                </p>
                {!done && (
                  <a
                    href={sections[id]}
                    className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    {t(`account.security.checks.${id}.action`)}
                  </a>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
