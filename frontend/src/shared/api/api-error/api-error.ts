import { isAxiosError } from 'axios'
import type { TFunction } from 'i18next'
import { z } from 'zod'
import { resources } from '@/shared/config'
import type { Messages } from '@/shared/config'

const apiErrorSchema = z.object({ error: z.string(), message: z.string() })

type KnownApiError = keyof Messages['apiErrors']

function apiErrorBody(error: unknown) {
  if (!isAxiosError(error)) {
    return undefined
  }
  const parsed = apiErrorSchema.safeParse(error.response?.data)
  return parsed.success ? parsed.data : undefined
}

export function apiErrorCode(error: unknown): string | undefined {
  return apiErrorBody(error)?.error
}

export function apiErrorMessage(error: unknown): string | undefined {
  return apiErrorBody(error)?.message
}

function isKnownApiError(code: string): code is KnownApiError {
  return Object.hasOwn(resources['pt-BR'].translation.apiErrors, code)
}

function passwordLengths(message: string): { min: number; max: number } | undefined {
  const match = /(\d+)\D+(\d+)/.exec(message)
  return match ? { min: Number(match[1]), max: Number(match[2]) } : undefined
}

export function apiErrorText(error: unknown, t: TFunction, fallback: string): string {
  const body = apiErrorBody(error)
  if (!body) {
    return fallback
  }
  if (!isKnownApiError(body.error)) {
    return body.message || fallback
  }
  if (body.error === 'weak_password') {
    const lengths = passwordLengths(body.message)
    return lengths ? t('apiErrors.weak_password', lengths) : body.message || fallback
  }
  return t(`apiErrors.${body.error}`)
}
