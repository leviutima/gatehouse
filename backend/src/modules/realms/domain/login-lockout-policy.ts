export class LoginLockoutPolicy {
  constructor(
    readonly maxFailures: number,
    readonly lockoutDuration: number,
  ) {}
}
