import { RouterProvider } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/entities/session'
import type { SessionUser } from '@/entities/session'
import { AccountPage } from '@/pages/account'
import { AccountShell } from '@/widgets/account-shell'
import { createAppRouter } from './router/router.tsx'
import type { AppRouter } from './router/router.tsx'
import { accountRealm } from './setup/session.ts'
import { SessionSplash } from './splash/SessionSplash.tsx'

const CONSOLE_REALM = 'master'
const CONSOLE_PATH = '/realms'

type AppState =
  | { kind: 'starting' }
  | { kind: 'account'; realm: string }
  | { kind: 'console'; router: AppRouter }
  | { kind: 'failed'; message: string | null }

function signedIn(user: SessionUser): AppState {
  return accountRealm === null
    ? { kind: 'console', router: createAppRouter(user) }
    : { kind: 'account', realm: accountRealm }
}

export function App() {
  const { t } = useTranslation()
  const session = useSession()
  const [state, setState] = useState<AppState>({ kind: 'starting' })

  useEffect(() => {
    session.start().then(
      (result) => {
        if (result.kind === 'signed_in') {
          setState(signedIn(result.user))
        }
      },
      (error: unknown) => {
        setState({
          kind: 'failed',
          message: error instanceof Error ? error.message : null,
        })
      },
    )
  }, [session])

  const area = accountRealm === null ? t('common.adminConsole') : t('account.title')

  switch (state.kind) {
    case 'starting':
      return <SessionSplash area={area} state="starting" />
    case 'failed':
      return (
        <SessionSplash
          area={area}
          state="failed"
          message={state.message ?? t('shell.splash.unknownError')}
          onRetry={() => void session.redirectToLogin()}
        />
      )
    case 'account':
      return (
        <AccountShell consoleHref={state.realm === CONSOLE_REALM ? CONSOLE_PATH : undefined}>
          <AccountPage realm={state.realm} />
        </AccountShell>
      )
    case 'console':
      return <RouterProvider router={state.router} />
  }
}
