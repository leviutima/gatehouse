import axios, { isAxiosError } from 'axios'
import type {
  AxiosInstance,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios'
import { hasHttpStatus } from '@/shared/api'
import { asksForDpopNonce, dpopNonce } from '@/shared/lib/dpop'
import { SessionExpiredError } from '../../model/auth-session/auth-session.ts'
import type { AuthSession } from '../../model/auth-session/auth-session.ts'

export function installSessionInterceptors(
  http: AxiosInstance,
  session: AuthSession,
): void {
  http.interceptors.request.use(async (config) =>
    authorize(config, session, await session.validAccessToken()),
  )

  http.interceptors.response.use(
    (response) => {
      rememberNonce(session, response)
      return response
    },
    async (error: unknown) => {
      if (isAxiosError(error)) {
        rememberNonce(session, error.response)
      }
      try {
        return await recover(error, session)
      } catch (failure) {
        if (failure instanceof SessionExpiredError) {
          await session.redirectToLogin()
        }
        throw failure
      }
    },
  )
}

async function authorize(
  config: InternalAxiosRequestConfig,
  session: AuthSession,
  accessToken: string,
): Promise<InternalAxiosRequestConfig> {
  const key = session.boundKey()
  if (!key) {
    config.headers.set('Authorization', `Bearer ${accessToken}`)
    config.headers.delete('DPoP')
    return config
  }
  config.headers.set('Authorization', `DPoP ${accessToken}`)
  config.headers.set(
    'DPoP',
    await key.proof({
      method: config.method ?? 'get',
      url: axios.getUri(config),
      accessToken,
    }),
  )
  return config
}

async function recover(
  error: unknown,
  session: AuthSession,
): Promise<AxiosResponse> {
  if (!isAxiosError(error) || !error.config || !hasHttpStatus(error, 401)) {
    throw error
  }
  if (asksForNonce(error)) {
    try {
      return await resend(error.config, session, await session.validAccessToken())
    } catch (retryError) {
      if (!hasHttpStatus(retryError, 401) || asksForNonce(retryError)) {
        throw retryError
      }
    }
  }
  const accessToken = await session.renewAccessToken()
  try {
    return await resend(error.config, session, accessToken)
  } catch (retryError) {
    if (hasHttpStatus(retryError, 401)) {
      throw new SessionExpiredError()
    }
    throw retryError
  }
}

async function resend(
  config: InternalAxiosRequestConfig,
  session: AuthSession,
  accessToken: string,
): Promise<AxiosResponse> {
  try {
    const response = await axios.request(
      await authorize(config, session, accessToken),
    )
    rememberNonce(session, response)
    return response
  } catch (error) {
    if (isAxiosError(error)) {
      rememberNonce(session, error.response)
    }
    throw error
  }
}

function asksForNonce(error: unknown): boolean {
  return isAxiosError(error) && asksForDpopNonce(error.response?.headers)
}

function rememberNonce(
  session: AuthSession,
  response: AxiosResponse | undefined,
): void {
  session.boundKey()?.rememberNonce(dpopNonce(response?.headers))
}
