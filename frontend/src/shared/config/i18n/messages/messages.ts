import type { TFunction } from 'i18next'
import { resources } from '../resources/resources.ts'
import type { Messages } from '../resources/resources.ts'

export type ValidationKey = keyof Messages['validation']

const validationPrefix = 'validation.'

export function validationKey(key: ValidationKey): string {
  return `${validationPrefix}${key}`
}

function isValidationKey(key: string): key is ValidationKey {
  return Object.hasOwn(resources['pt-BR'].translation.validation, key)
}

export function translateMessage(
  t: TFunction,
  message: string | undefined,
  params: Record<string, string | number> = {},
): string | undefined {
  if (!message) {
    return undefined
  }
  if (!message.startsWith(validationPrefix)) {
    return message
  }
  const key = message.slice(validationPrefix.length)
  return isValidationKey(key) ? t(`validation.${key}`, params) : message
}
