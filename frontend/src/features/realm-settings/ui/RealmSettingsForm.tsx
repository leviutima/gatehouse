import { zodResolver } from '@hookform/resolvers/zod'
import { Alert, Button, Field, Input, Switch } from '@leviutima/ds'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { realmQueryKey, realmsQueryKey, updateRealm } from '@/entities/realm'
import type { Realm, RealmSettings } from '@/entities/realm'
import { apiErrorCode, apiErrorMessage } from '@/shared/api'
import { formatDuration, minutesToSeconds } from '@/shared/lib/duration'
import { FormFooter, SettingsSection } from '@/shared/ui'
import {
  lockoutMinutesRange,
  loginFailuresRange,
  realmSettingsFormSchema,
  realmSettingsFormValues,
  serverFieldError,
  toRealmSettings,
} from '../model/realm-settings-form/realm-settings-form.ts'
import type { RealmSettingsFormValues } from '../model/realm-settings-form/realm-settings-form.ts'

const durations = [
  {
    name: 'accessTokenLifespan',
    label: 'Access token lifespan',
    hint: 'How long an access token stays valid. Short keeps removed roles from lingering.',
  },
  {
    name: 'sessionIdleTimeout',
    label: 'Session idle timeout',
    hint: 'A sign-in session ends after this long without use.',
  },
  {
    name: 'sessionMaxLifespan',
    label: 'Session max lifespan',
    hint: 'A sign-in session ends after this long, used or not.',
  },
] as const

interface RealmSettingsFormProps {
  realm: Realm
}

export function RealmSettingsForm({ realm }: RealmSettingsFormProps) {
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: (settings: Partial<RealmSettings>) => updateRealm(realm.name, settings),
    onSuccess: (saved) => {
      queryClient.setQueryData(realmQueryKey(realm.name), saved)
      return queryClient.invalidateQueries({ queryKey: realmsQueryKey, exact: true })
    },
  })
  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors, isSubmitting, isDirty, isSubmitSuccessful },
  } = useForm<RealmSettingsFormValues>({
    resolver: zodResolver(realmSettingsFormSchema),
    defaultValues: realmSettingsFormValues(realm),
  })

  const lifespans = useWatch({
    control,
    name: ['accessTokenLifespan', 'sessionIdleTimeout', 'sessionMaxLifespan'],
  })
  const [bruteForceProtected, lockoutMinutes] = useWatch({
    control,
    name: ['bruteForceProtected', 'lockoutMinutes'],
  })
  const lockoutOff = !bruteForceProtected

  const onSubmit = handleSubmit(async (values) => {
    try {
      reset(realmSettingsFormValues(await save.mutateAsync(toRealmSettings(values))))
    } catch (error) {
      const code = apiErrorCode(error)
      const fieldError = serverFieldError(code, apiErrorMessage(error))
      if (fieldError) {
        setError(fieldError.field, { message: fieldError.message }, { shouldFocus: true })
        return
      }
      setError('root', {
        message:
          code === 'realm_status_requires_global_admin'
            ? 'Only an admin of the master realm can enable or disable a realm.'
            : (apiErrorMessage(error) ?? 'The settings could not be saved.'),
      })
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate>
      <SettingsSection title="General" description="The name people see for this realm, and whether it accepts sign-ins.">
        <div className="flex max-w-xl flex-col gap-4">
          <Field label="Display name" error={errors.displayName?.message} required>
            <Input {...register('displayName')} autoComplete="off" />
          </Field>
          <div>
            <Switch {...register('enabled')} label="Enabled" />
            <p className="mt-1 text-xs text-muted-foreground">
              A disabled realm rejects sign-ins and its tokens stop working.
            </p>
          </div>
        </div>
      </SettingsSection>
      <SettingsSection title="Passwords" description="The rule for passwords set from now on. Existing passwords keep working.">
        <Field
          label="Minimum length"
          hint="Never below 8."
          error={errors.passwordMinLength?.message}
        >
          <Input {...register('passwordMinLength', { valueAsNumber: true })} type="number" className="max-w-32" />
        </Field>
      </SettingsSection>
      <SettingsSection
        title="Brute force protection"
        description="Locks a user for a while after too many wrong passwords in a row. A locked user sees the usual wrong-password message, so the lock never reveals which accounts exist. Unlock them from their user page."
      >
        <div className="flex max-w-xl flex-col gap-4">
          <div>
            <Switch {...register('bruteForceProtected')} label="Enabled" />
            <p className="mt-1 text-xs text-muted-foreground">
              Turning it off lets anyone keep guessing passwords, and users locked right now can sign in again at once.
            </p>
          </div>
          <Field
            label="Max login failures"
            hint={`Wrong passwords in a row before the lock. From ${loginFailuresRange.min} to ${loginFailuresRange.max}.`}
            error={errors.maxLoginFailures?.message}
            disabled={lockoutOff}
          >
            <Input
              {...register('maxLoginFailures', { valueAsNumber: true })}
              type="number"
              min={loginFailuresRange.min}
              max={loginFailuresRange.max}
              disabled={lockoutOff}
              className="max-w-32"
            />
          </Field>
          <Field
            label="Lockout duration"
            hint={[
              `In minutes, from ${lockoutMinutesRange.min} to ${lockoutMinutesRange.max} (24 h).`,
              lockoutMinutes >= lockoutMinutesRange.min
                ? formatDuration(minutesToSeconds(lockoutMinutes))
                : '',
            ]
              .filter(Boolean)
              .join(' · ')}
            error={errors.lockoutMinutes?.message}
            disabled={lockoutOff}
          >
            <Input
              {...register('lockoutMinutes', { valueAsNumber: true })}
              type="number"
              min={lockoutMinutesRange.min}
              max={lockoutMinutesRange.max}
              disabled={lockoutOff}
              className="max-w-32"
            />
          </Field>
        </div>
      </SettingsSection>
      <SettingsSection title="Tokens and sessions" description="Durations in seconds. Shorter is safer; longer asks users to sign in less often.">
        <div className="flex max-w-xl flex-col gap-4">
          {durations.map((duration, index) => (
            <Field
              key={duration.name}
              label={duration.label}
              hint={[formatDuration(lifespans[index]), duration.hint].filter(Boolean).join(' · ')}
              error={errors[duration.name]?.message}
            >
              <Input {...register(duration.name, { valueAsNumber: true })} type="number" className="max-w-32" />
            </Field>
          ))}
        </div>
      </SettingsSection>
      <FormFooter>
        {errors.root && <Alert tone="error">{errors.root.message}</Alert>}
        <div className="flex items-center gap-3">
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            Save changes
          </Button>
          {isSubmitSuccessful && !isDirty && (
            <span className="text-sm text-muted-foreground" role="status">
              Saved.
            </span>
          )}
        </div>
      </FormFooter>
    </form>
  )
}
