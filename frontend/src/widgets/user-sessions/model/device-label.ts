import type { TFunction } from 'i18next'
import type { Device } from '@/entities/user-session'

export function deviceLabel({ browser, os }: Device, t: TFunction): string {
  if (browser && os) {
    return t('users.sessions.device', { browser, os })
  }
  return browser ?? os ?? t('users.sessions.unknownDevice')
}
