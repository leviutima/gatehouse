import type { Account } from '@/entities/account'

const FEW_RECOVERY_CODES = 3

export type SecurityCheckId = 'mfa' | 'codes' | 'email'

export interface SecurityCheck {
  id: SecurityCheckId
  done: boolean
}

export function securityChecks(account: Account): SecurityCheck[] {
  return [
    { id: 'mfa', done: account.otpConfigured },
    ...(account.otpConfigured
      ? [{ id: 'codes' as const, done: account.recoveryCodesLeft >= FEW_RECOVERY_CODES }]
      : []),
    { id: 'email', done: account.emailVerified },
  ]
}
