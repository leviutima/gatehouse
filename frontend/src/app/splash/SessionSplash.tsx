import { Button } from '@leviutima/ds'
import { BrandMark } from '@/shared/ui'

type SessionSplashProps =
  | { state: 'starting' }
  | { state: 'failed'; message: string; onRetry(): void }

export function SessionSplash(props: SessionSplashProps) {
  return (
    <main className="flex min-h-dvh flex-col bg-background px-6 text-foreground">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <BrandMark size="lg" />
        <p className="mt-4 text-lg font-semibold tracking-tight">Gatehouse</p>
        <p className="text-sm text-muted-foreground">Admin console</p>

        {props.state === 'starting' ? (
          <div
            role="status"
            className="mt-10 flex items-center gap-2.5 text-sm text-muted-foreground"
          >
            <span
              aria-hidden
              className="size-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent motion-reduce:animate-none motion-reduce:border-t-current motion-reduce:opacity-60"
            />
            Signing you in…
          </div>
        ) : (
          <div role="alert" className="mt-10 flex w-full max-w-sm flex-col items-center">
            <h1 className="text-base font-semibold">Could not sign in</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              The session could not be started. Your account and data are unchanged.
            </p>
            <p className="mt-4 w-full rounded-md border border-border bg-subtle px-3 py-2 text-left font-mono text-xs break-words text-muted-foreground">
              {props.message}
            </p>
            <Button className="mt-5" onClick={props.onRetry} autoFocus>
              Try again
            </Button>
          </div>
        )}
      </div>
      <p className="py-6 text-center text-xs text-muted-foreground">
        Identity and access for every realm
      </p>
    </main>
  )
}
