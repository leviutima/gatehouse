export {
  changeOwnPassword,
  confirmOtpSetup,
  removeOwnOtp,
  renewRecoveryCodes,
  requestEmailChange,
  startOtpSetup,
  updateProfile,
} from './api/account-api/account-api.ts'
export { accountQueryKey, useAccountQuery } from './api/use-account-query/use-account-query.ts'
export type { Account, OtpSetup } from './model/account-schema/account.schema.ts'
