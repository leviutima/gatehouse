import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'
import { SessionContext } from '@/entities/session'
import { i18n } from './i18n.ts'
import { queryClient } from './query-client.ts'
import { session } from './session.ts'

interface AppProvidersProps {
  children: ReactNode
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <I18nextProvider i18n={i18n}>
      <SessionContext value={session}>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </SessionContext>
    </I18nextProvider>
  )
}
