import { definedFields } from '../../../shared/testing/defined-fields.js';
import { TEST_NOW } from '../../../shared/testing/test-clock.js';
import type { LoginLockoutPolicy } from '../../realms/domain/login-lockout-policy.js';
import { User, type UserProps } from '../domain/entities/user.entity.js';
import { UserAlreadyExistsError } from '../domain/errors/user-already-exists.error.js';
import {
  AnonymizeUserData,
  ChangeEmailData,
  CreateUserData,
  Page,
  UpdateUserData,
  UserQuery,
  UserRepository,
} from '../domain/repositories/user.repository.js';

const sameText = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export class InMemoryUserRepository extends UserRepository {
  users: User[];
  private readonly lastLoginFailures = new Map<string, Date>();

  constructor(users: User[] = []) {
    super();
    this.users = [...users];
  }

  findById(realmId: string, id: string): Promise<User | null> {
    return Promise.resolve(
      this.users.find((user) => user.realmId === realmId && user.id === id) ??
        null,
    );
  }

  findByEmail(realmId: string, email: string): Promise<User | null> {
    return Promise.resolve(
      this.users.find(
        (user) => user.realmId === realmId && sameText(user.email, email),
      ) ?? null,
    );
  }

  findByUsername(realmId: string, username: string): Promise<User | null> {
    return Promise.resolve(
      this.users.find(
        (user) => user.realmId === realmId && sameText(user.username, username),
      ) ?? null,
    );
  }

  list(
    realmId: string,
    { offset, limit }: Page,
    query: UserQuery = {},
  ): Promise<User[]> {
    return Promise.resolve(
      this.matching(realmId, query)
        .sort((a, b) => a.username.localeCompare(b.username))
        .slice(offset, offset + limit),
    );
  }

  count(realmId: string, query: UserQuery = {}): Promise<number> {
    return Promise.resolve(this.matching(realmId, query).length);
  }

  create(data: CreateUserData): Promise<User> {
    const taken = this.users.some(
      (user) =>
        user.realmId === data.realmId &&
        (sameText(user.username, data.username) ||
          sameText(user.email, data.email)),
    );
    if (taken) {
      return Promise.reject(new UserAlreadyExistsError());
    }
    const user = new User({
      id: `user-${this.users.length + 1}`,
      name: null,
      enabled: true,
      loginFailures: 0,
      lockedUntil: null,
      otpSecret: null,
      otpLastUsedStep: null,
      anonymizedAt: null,
      createdAt: TEST_NOW,
      updatedAt: TEST_NOW,
      ...data,
    });
    this.users.push(user);
    return Promise.resolve(user);
  }

  update(id: string, data: UpdateUserData): Promise<User> {
    return Promise.resolve(this.replace(id, definedFields(data)));
  }

  changeEmail(id: string, data: ChangeEmailData): Promise<User> {
    const { realmId } = this.users.find((user) => user.id === id)!;
    const taken = this.users.some(
      (user) =>
        user.id !== id &&
        user.realmId === realmId &&
        (sameText(user.email, data.email) ||
          (data.username !== undefined &&
            sameText(user.username, data.username))),
    );
    return taken
      ? Promise.reject(new UserAlreadyExistsError())
      : Promise.resolve(
          this.replace(id, { ...definedFields(data), emailVerified: true }),
        );
  }

  recordLoginFailure(
    id: string,
    { maxFailures, lockoutDuration }: LoginLockoutPolicy,
    now: Date,
  ): Promise<void> {
    const current = this.users.find((user) => user.id === id);
    if (!current) {
      return Promise.resolve();
    }
    const last = this.lastLoginFailures.get(id);
    const stale =
      !last ||
      last.getTime() <= now.getTime() - lockoutDuration * 1000 ||
      (current.lockedUntil !== null && current.lockedUntil <= now);
    const loginFailures = stale ? 1 : current.loginFailures + 1;
    this.lastLoginFailures.set(id, now);
    this.replace(id, {
      loginFailures,
      lockedUntil:
        loginFailures >= maxFailures
          ? new Date(now.getTime() + lockoutDuration * 1000)
          : null,
    });
    return Promise.resolve();
  }

  clearLoginFailures(id: string): Promise<void> {
    this.lastLoginFailures.delete(id);
    this.replace(id, { loginFailures: 0, lockedUntil: null });
    return Promise.resolve();
  }

  enrollOtp(id: string, encryptedSecret: string): Promise<void> {
    this.replace(id, { otpSecret: encryptedSecret, otpLastUsedStep: null });
    return Promise.resolve();
  }

  consumeOtpStep(id: string, step: number): Promise<boolean> {
    const current = this.users.find((user) => user.id === id);
    if (
      !current?.hasOtp ||
      (current.otpLastUsedStep !== null && current.otpLastUsedStep >= step)
    ) {
      return Promise.resolve(false);
    }
    this.replace(id, { otpLastUsedStep: step });
    return Promise.resolve(true);
  }

  removeOtp(id: string): Promise<void> {
    this.replace(id, { otpSecret: null, otpLastUsedStep: null });
    return Promise.resolve();
  }

  anonymize(id: string, data: AnonymizeUserData): Promise<User> {
    return Promise.resolve(
      this.replace(id, {
        ...data,
        name: null,
        emailVerified: false,
        enabled: false,
        loginFailures: 0,
        lockedUntil: null,
        otpSecret: null,
        otpLastUsedStep: null,
      }),
    );
  }

  delete(id: string): Promise<void> {
    this.users = this.users.filter((user) => user.id !== id);
    return Promise.resolve();
  }

  private matching(realmId: string, { search }: UserQuery): User[] {
    const needle = search?.toLowerCase();
    return this.users.filter(
      (user) =>
        user.realmId === realmId &&
        (!needle ||
          user.username.toLowerCase().includes(needle) ||
          user.email.toLowerCase().includes(needle) ||
          user.name?.toLowerCase().includes(needle)),
    );
  }

  private replace(id: string, changes: Partial<UserProps>): User {
    const index = this.users.findIndex((user) => user.id === id);
    const current = this.users[index];
    const updated = new User({
      id: current.id,
      realmId: current.realmId,
      username: current.username,
      name: current.name,
      email: current.email,
      emailVerified: current.emailVerified,
      passwordHash: current.passwordHash,
      enabled: current.enabled,
      loginFailures: current.loginFailures,
      lockedUntil: current.lockedUntil,
      otpSecret: current.otpSecret,
      otpLastUsedStep: current.otpLastUsedStep,
      anonymizedAt: current.anonymizedAt,
      createdAt: current.createdAt,
      updatedAt: current.updatedAt,
      ...changes,
    });
    this.users[index] = updated;
    return updated;
  }
}
