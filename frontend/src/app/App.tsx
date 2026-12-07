import { RouterProvider } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useSession } from '@/entities/session'
import { createAppRouter } from './router/router.tsx'
import type { AppRouter } from './router/router.tsx'
import { SessionSplash } from './splash/SessionSplash.tsx'

type AppState =
  | { kind: 'starting' }
  | { kind: 'signed_in'; router: AppRouter }
  | { kind: 'failed'; message: string }

export function App() {
  const session = useSession()
  const [state, setState] = useState<AppState>({ kind: 'starting' })

  useEffect(() => {
    session.start().then(
      (result) => {
        if (result.kind === 'signed_in') {
          setState({ kind: 'signed_in', router: createAppRouter(result.user) })
        }
      },
      (error: unknown) => {
        setState({
          kind: 'failed',
          message: error instanceof Error ? error.message : 'Unknown error',
        })
      },
    )
  }, [session])

  switch (state.kind) {
    case 'starting':
      return <SessionSplash state="starting" />
    case 'failed':
      return (
        <SessionSplash
          state="failed"
          message={state.message}
          onRetry={() => void session.redirectToLogin()}
        />
      )
    case 'signed_in':
      return <RouterProvider router={state.router} />
  }
}
