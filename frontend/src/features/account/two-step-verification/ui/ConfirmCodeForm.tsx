import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Field, Input } from '@leviutima/ds'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { confirmOtpSetup } from '@/entities/account'
import type { OtpSetup } from '@/entities/account'
import { apiErrorCode, apiErrorText } from '@/shared/api'
import { translateMessage, validationKey } from '@/shared/config'
import { CopyButton } from '@/shared/ui'

const codeSchema = z.object({
  code: z
    .string()
    .transform((code) => code.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{6}$/, validationKey('enterOtpCode'))),
})

type CodeValues = z.infer<typeof codeSchema>

interface ConfirmCodeFormProps {
  realm: string
  setup: OtpSetup
  onConfirmed(recoveryCodes: string[]): void
  onCancel(): void
}

export function ConfirmCodeForm({ realm, setup, onConfirmed, onCancel }: ConfirmCodeFormProps) {
  const { t } = useTranslation()
  const { qrCode, secret, setupToken } = setup
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CodeValues>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: '' },
  })

  const submit = handleSubmit(async ({ code }) => {
    try {
      onConfirmed(await confirmOtpSetup(realm, { setupToken, code }))
    } catch (error) {
      setError(
        apiErrorCode(error) === 'invalid_otp_code' ? 'code' : 'root',
        { message: apiErrorText(error, t, t('account.mfa.turnOnFailed')) },
        { shouldFocus: true },
      )
    }
  })

  return (
    <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t('account.mfa.scan')}</p>
      <svg
        viewBox={`0 0 ${qrCode.size} ${qrCode.size}`}
        role="img"
        aria-label={t('account.mfa.qrCode')}
        shapeRendering="crispEdges"
        className="size-48 rounded-md border border-border"
      >
        <rect width={qrCode.size} height={qrCode.size} fill="#fff" />
        <path d={qrCode.path} fill="#000" />
      </svg>
      <div className="text-sm">
        <p className="text-muted-foreground">{t('account.mfa.typeSecret')}</p>
        <div className="mt-1 flex items-center gap-1">
          <code className="rounded border border-border bg-subtle px-2 py-1 font-mono text-xs break-all">
            {secret}
          </code>
          <CopyButton value={secret} label={t('account.mfa.copySecret')} />
        </div>
      </div>
      <Field label={t('account.mfa.code')} error={translateMessage(t, errors.code?.message)}>
        <Input
          {...register('code')}
          inputMode="numeric"
          autoComplete="one-time-code"
          className="max-w-40"
          autoFocus
        />
      </Field>
      {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
      <div className="flex items-center gap-2">
        <Button type="submit" loading={isSubmitting}>
          {t('account.mfa.turnOn')}
        </Button>
        <Button variant="ghost" disabled={isSubmitting} onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  )
}
