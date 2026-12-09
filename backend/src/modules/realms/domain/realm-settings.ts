import { InvalidRealmConfigurationError } from './errors/invalid-realm-configuration.error.js';
import { PASSWORD_MAX_LENGTH } from './password-policy.js';

const REALM_NAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const DISPLAY_NAME_MAX_LENGTH = 100;
const PASSWORD_MIN_LENGTH_FLOOR = 8;
const ACCESS_TOKEN_LIFESPAN_MIN = 60;
const ACCESS_TOKEN_LIFESPAN_MAX = 24 * 60 * 60;
const SESSION_LIFESPAN_MIN = 5 * 60;
const SESSION_LIFESPAN_MAX = 30 * 24 * 60 * 60;
const MAX_LOGIN_FAILURES_MIN = 1;
const MAX_LOGIN_FAILURES_MAX = 100;
const LOCKOUT_DURATION_MIN = 60;
const LOCKOUT_DURATION_MAX = 24 * 60 * 60;
const KEY_ROTATION_DAYS_MIN = 1;
const KEY_ROTATION_DAYS_MAX = 365;

export const DEFAULT_SESSION_IDLE_TIMEOUT = 30 * 60;
export const DEFAULT_SESSION_MAX_LIFESPAN = 10 * 60 * 60;

export interface RealmSettings {
  name: string;
  displayName: string;
  passwordMinLength?: number;
  accessTokenLifespan?: number;
  sessionIdleTimeout?: number;
  sessionMaxLifespan?: number;
  maxLoginFailures?: number;
  lockoutDuration?: number;
  keyRotationDays?: number | null;
}

export function assertValidRealmSettings({
  name,
  displayName,
  passwordMinLength,
  accessTokenLifespan,
  sessionIdleTimeout,
  sessionMaxLifespan,
  maxLoginFailures,
  lockoutDuration,
  keyRotationDays,
}: RealmSettings): void {
  if (!REALM_NAME_PATTERN.test(name)) {
    throw new InvalidRealmConfigurationError(
      'Realm name must be 1-63 lowercase letters, digits or hyphens, not starting or ending with a hyphen',
    );
  }
  const displayNameLength = displayName.trim().length;
  if (displayNameLength === 0 || displayNameLength > DISPLAY_NAME_MAX_LENGTH) {
    throw new InvalidRealmConfigurationError(
      `Display name must have 1-${DISPLAY_NAME_MAX_LENGTH} characters`,
    );
  }
  if (
    passwordMinLength !== undefined &&
    !isIntegerBetween(
      passwordMinLength,
      PASSWORD_MIN_LENGTH_FLOOR,
      PASSWORD_MAX_LENGTH,
    )
  ) {
    throw new InvalidRealmConfigurationError(
      `Password minimum length must be between ${PASSWORD_MIN_LENGTH_FLOOR} and ${PASSWORD_MAX_LENGTH}`,
    );
  }
  if (
    accessTokenLifespan !== undefined &&
    !isIntegerBetween(
      accessTokenLifespan,
      ACCESS_TOKEN_LIFESPAN_MIN,
      ACCESS_TOKEN_LIFESPAN_MAX,
    )
  ) {
    throw new InvalidRealmConfigurationError(
      `Access token lifespan must be between ${ACCESS_TOKEN_LIFESPAN_MIN} and ${ACCESS_TOKEN_LIFESPAN_MAX} seconds`,
    );
  }
  for (const [label, value] of [
    ['Session idle timeout', sessionIdleTimeout],
    ['Session max lifespan', sessionMaxLifespan],
  ] as const) {
    if (
      value !== undefined &&
      !isIntegerBetween(value, SESSION_LIFESPAN_MIN, SESSION_LIFESPAN_MAX)
    ) {
      throw new InvalidRealmConfigurationError(
        `${label} must be between ${SESSION_LIFESPAN_MIN} and ${SESSION_LIFESPAN_MAX} seconds`,
      );
    }
  }
  if (
    sessionIdleTimeout !== undefined &&
    sessionMaxLifespan !== undefined &&
    sessionIdleTimeout > sessionMaxLifespan
  ) {
    throw new InvalidRealmConfigurationError(
      'Session idle timeout cannot exceed the session max lifespan',
    );
  }
  if (
    maxLoginFailures !== undefined &&
    !isIntegerBetween(
      maxLoginFailures,
      MAX_LOGIN_FAILURES_MIN,
      MAX_LOGIN_FAILURES_MAX,
    )
  ) {
    throw new InvalidRealmConfigurationError(
      `Max login failures must be between ${MAX_LOGIN_FAILURES_MIN} and ${MAX_LOGIN_FAILURES_MAX}`,
    );
  }
  if (
    lockoutDuration !== undefined &&
    !isIntegerBetween(
      lockoutDuration,
      LOCKOUT_DURATION_MIN,
      LOCKOUT_DURATION_MAX,
    )
  ) {
    throw new InvalidRealmConfigurationError(
      `Lockout duration must be between ${LOCKOUT_DURATION_MIN} and ${LOCKOUT_DURATION_MAX} seconds`,
    );
  }
  if (
    typeof keyRotationDays === 'number' &&
    !isIntegerBetween(
      keyRotationDays,
      KEY_ROTATION_DAYS_MIN,
      KEY_ROTATION_DAYS_MAX,
    )
  ) {
    throw new InvalidRealmConfigurationError(
      `Key rotation must be every ${KEY_ROTATION_DAYS_MIN} to ${KEY_ROTATION_DAYS_MAX} days`,
    );
  }
}

function isIntegerBetween(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}
