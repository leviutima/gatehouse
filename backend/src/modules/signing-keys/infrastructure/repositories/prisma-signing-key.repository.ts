import { Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../../../../shared/infrastructure/prisma/prisma-errors.js';
import { PrismaService } from '../../../../shared/infrastructure/prisma/prisma.service.js';
import type { SigningKey } from '../../domain/entities/signing-key.entity.js';
import { ActiveSigningKeyAlreadyExistsError } from '../../domain/errors/active-signing-key-already-exists.error.js';
import {
  CreateSigningKeyData,
  SigningKeyRepository,
} from '../../domain/repositories/signing-key.repository.js';
import { SigningKeyStatus } from '../../domain/signing-key-status.js';
import { SigningKeyMapper } from '../mappers/signing-key.mapper.js';

@Injectable()
export class PrismaSigningKeyRepository extends SigningKeyRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findActive(realmId: string): Promise<SigningKey | null> {
    const row = await this.prisma.db.signingKey.findFirst({
      where: { realmId, status: SigningKeyStatus.ACTIVE },
    });
    return row ? SigningKeyMapper.toDomain(row) : null;
  }

  async findPublished(realmId: string, now: Date): Promise<SigningKey[]> {
    const rows = await this.prisma.db.signingKey.findMany({
      where: {
        realmId,
        OR: [
          { status: SigningKeyStatus.ACTIVE },
          { retireAt: null },
          { retireAt: { gt: now } },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => SigningKeyMapper.toDomain(row));
  }

  async findById(realmId: string, id: string): Promise<SigningKey | null> {
    const row = await this.prisma.db.signingKey.findFirst({
      where: { realmId, id },
    });
    return row ? SigningKeyMapper.toDomain(row) : null;
  }

  async demoteActive(
    realmId: string,
    id: string,
    retireAt: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.db.signingKey.updateMany({
      where: { realmId, id, status: SigningKeyStatus.ACTIVE },
      data: { status: SigningKeyStatus.PASSIVE, retireAt },
    });
    return count === 1;
  }

  async deletePassive(realmId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.db.signingKey.deleteMany({
      where: { realmId, id, status: SigningKeyStatus.PASSIVE },
    });
    return count === 1;
  }

  async deleteRetired(realmId: string, now: Date): Promise<void> {
    await this.prisma.db.signingKey.deleteMany({
      where: {
        realmId,
        status: SigningKeyStatus.PASSIVE,
        retireAt: { lte: now },
      },
    });
  }

  async create(data: CreateSigningKeyData): Promise<SigningKey> {
    try {
      const row = await this.prisma.db.signingKey.create({ data });
      return SigningKeyMapper.toDomain(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ActiveSigningKeyAlreadyExistsError();
      }
      throw error;
    }
  }
}
