import { Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../../../../shared/infrastructure/prisma/prisma-errors.js';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service.js';
import type { LoginLockoutPolicy } from '../../../realms/domain/login-lockout-policy.js';
import type { User } from '../../domain/entities/user.entity.js';
import { UserAlreadyExistsError } from '../../domain/errors/user-already-exists.error.js';
import {
  AnonymizeUserData,
  ChangeEmailData,
  CreateUserData,
  Page,
  UpdateUserData,
  UserQuery,
  UserRepository,
} from '../../domain/repositories/user.repository.js';
import { UserMapper } from '../mappers/user.mapper.js';

function userWhere(realmId: string, { search }: UserQuery) {
  if (!search) {
    return { realmId };
  }
  const contains = {
    contains: search.replace(/[\\%_]/g, (character) => `\\${character}`),
    mode: 'insensitive' as const,
  };
  return {
    realmId,
    OR: [{ username: contains }, { email: contains }, { name: contains }],
  };
}

@Injectable()
export class PrismaUserRepository extends UserRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findById(realmId: string, id: string): Promise<User | null> {
    const row = await this.prisma.db.user.findUnique({
      where: { realmId_id: { realmId, id } },
    });
    return row ? UserMapper.toDomain(row) : null;
  }

  async findByEmail(realmId: string, email: string): Promise<User | null> {
    const row = await this.prisma.db.user.findUnique({
      where: { realmId_email: { realmId, email } },
    });
    return row ? UserMapper.toDomain(row) : null;
  }

  async findByUsername(
    realmId: string,
    username: string,
  ): Promise<User | null> {
    const row = await this.prisma.db.user.findUnique({
      where: { realmId_username: { realmId, username } },
    });
    return row ? UserMapper.toDomain(row) : null;
  }

  async list(
    realmId: string,
    { offset, limit }: Page,
    query: UserQuery = {},
  ): Promise<User[]> {
    const rows = await this.prisma.db.user.findMany({
      where: userWhere(realmId, query),
      orderBy: { username: 'asc' },
      skip: offset,
      take: limit,
    });
    return rows.map((row) => UserMapper.toDomain(row));
  }

  count(realmId: string, query: UserQuery = {}): Promise<number> {
    return this.prisma.db.user.count({ where: userWhere(realmId, query) });
  }

  async create(data: CreateUserData): Promise<User> {
    try {
      const row = await this.prisma.db.user.create({ data });
      return UserMapper.toDomain(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new UserAlreadyExistsError();
      }
      throw error;
    }
  }

  async update(id: string, data: UpdateUserData): Promise<User> {
    const row = await this.prisma.db.user.update({ where: { id }, data });
    return UserMapper.toDomain(row);
  }

  async changeEmail(id: string, data: ChangeEmailData): Promise<User> {
    try {
      const row = await this.prisma.db.user.update({
        where: { id },
        data: {
          ...data,
          emailVerified: true,
          passwordResetTokens: { deleteMany: {} },
        },
      });
      return UserMapper.toDomain(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new UserAlreadyExistsError();
      }
      throw error;
    }
  }

  async recordLoginFailure(
    id: string,
    { maxFailures, lockoutDuration }: LoginLockoutPolicy,
    now: Date,
  ): Promise<void> {
    const windowStart = new Date(now.getTime() - lockoutDuration * 1000);
    const lockedUntil = new Date(now.getTime() + lockoutDuration * 1000);
    await this.prisma.db.$executeRaw`
      WITH next AS (
        SELECT CASE
          WHEN last_login_failure_at IS NULL
            OR last_login_failure_at <= ${windowStart}
            OR locked_until <= ${now}
          THEN 1
          ELSE login_failures + 1
        END AS failures
        FROM users WHERE id = ${id}::uuid
      )
      UPDATE users SET
        login_failures = next.failures,
        last_login_failure_at = ${now},
        locked_until = CASE
          WHEN next.failures >= ${maxFailures} THEN ${lockedUntil}::timestamptz
          ELSE NULL
        END
      FROM next
      WHERE users.id = ${id}::uuid
    `;
  }

  async clearLoginFailures(id: string): Promise<void> {
    await this.prisma.db.user.update({
      where: { id },
      data: { loginFailures: 0, lastLoginFailureAt: null, lockedUntil: null },
    });
  }

  async enrollOtp(id: string, encryptedSecret: string): Promise<void> {
    await this.prisma.db.user.update({
      where: { id },
      data: { otpSecret: encryptedSecret, otpLastUsedStep: null },
    });
  }

  async consumeOtpStep(id: string, step: number): Promise<boolean> {
    const { count } = await this.prisma.db.user.updateMany({
      where: {
        id,
        otpSecret: { not: null },
        OR: [{ otpLastUsedStep: null }, { otpLastUsedStep: { lt: step } }],
      },
      data: { otpLastUsedStep: step },
    });
    return count === 1;
  }

  async removeOtp(id: string): Promise<void> {
    await this.prisma.db.user.update({
      where: { id },
      data: { otpSecret: null, otpLastUsedStep: null },
    });
  }

  async anonymize(id: string, data: AnonymizeUserData): Promise<User> {
    const row = await this.prisma.db.user.update({
      where: { id },
      data: {
        ...data,
        name: null,
        emailVerified: false,
        enabled: false,
        loginFailures: 0,
        lastLoginFailureAt: null,
        lockedUntil: null,
        otpSecret: null,
        otpLastUsedStep: null,
        sessions: { deleteMany: {} },
        authorizationCodes: { deleteMany: {} },
        refreshTokens: { deleteMany: {} },
        recoveryCodes: { deleteMany: {} },
        loginChallenges: { deleteMany: {} },
        passwordResetTokens: { deleteMany: {} },
        emailVerificationTokens: { deleteMany: {} },
        roles: { deleteMany: {} },
      },
    });
    return UserMapper.toDomain(row);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.db.user.deleteMany({ where: { id } });
  }
}
