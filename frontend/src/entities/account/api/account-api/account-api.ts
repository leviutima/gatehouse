import { adminHttp } from '@/shared/api'
import {
  accountSchema,
  otpSetupSchema,
  recoveryCodesSchema,
} from '../../model/account-schema/account.schema.ts'
import type { Account, OtpSetup } from '../../model/account-schema/account.schema.ts'

function accountPath(realm: string): string {
  return `/realms/${encodeURIComponent(realm)}/account`
}

export async function getAccount(realm: string): Promise<Account> {
  const response = await adminHttp.get<unknown>(accountPath(realm))
  return accountSchema.parse(response.data)
}

export async function updateProfile(
  realm: string,
  profile: { name: string | null },
): Promise<Account> {
  const response = await adminHttp.patch<unknown>(accountPath(realm), profile)
  return accountSchema.parse(response.data)
}

export async function changeOwnPassword(
  realm: string,
  passwords: { currentPassword: string; newPassword: string },
): Promise<void> {
  await adminHttp.put(`${accountPath(realm)}/password`, passwords)
}

export async function requestEmailChange(
  realm: string,
  change: { currentPassword: string; newEmail: string; locale: string },
): Promise<void> {
  await adminHttp.post(`${accountPath(realm)}/email`, change)
}

export async function startOtpSetup(realm: string, currentPassword: string): Promise<OtpSetup> {
  const response = await adminHttp.post<unknown>(`${accountPath(realm)}/otp/setup`, {
    currentPassword,
  })
  return otpSetupSchema.parse(response.data)
}

export async function confirmOtpSetup(
  realm: string,
  confirmation: { setupToken: string; code: string },
): Promise<string[]> {
  const response = await adminHttp.post<unknown>(`${accountPath(realm)}/otp/confirm`, confirmation)
  return recoveryCodesSchema.parse(response.data).recoveryCodes
}

export async function renewRecoveryCodes(
  realm: string,
  currentPassword: string,
): Promise<string[]> {
  const response = await adminHttp.post<unknown>(`${accountPath(realm)}/otp/recovery-codes`, {
    currentPassword,
  })
  return recoveryCodesSchema.parse(response.data).recoveryCodes
}

export async function removeOwnOtp(realm: string, currentPassword: string): Promise<void> {
  await adminHttp.post(`${accountPath(realm)}/otp/remove`, { currentPassword })
}
