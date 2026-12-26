import type { Messages } from '../../resources/resources.ts'
import { account } from './account.ts'
import { apiErrors } from './api-errors.ts'
import { audit } from './audit.ts'
import { clients } from './clients.ts'
import { common } from './common.ts'
import { keys } from './keys.ts'
import { realms } from './realms.ts'
import { roles } from './roles.ts'
import { shell } from './shell.ts'
import { tips } from './tips.ts'
import { tour } from './tour.ts'
import { users } from './users.ts'
import { validation } from './validation.ts'

export const en: Messages = {
  common,
  shell,
  realms,
  clients,
  users,
  roles,
  keys,
  audit,
  validation,
  account,
  apiErrors,
  tips,
  tour,
}
