import { AsyncLocalStorage } from 'node:async_hooks';
import {
  Injectable,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../../../generated/prisma/client.js';
import type { Env } from '../config/env.schema.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnApplicationShutdown
{
  private readonly transactions =
    new AsyncLocalStorage<Prisma.TransactionClient>();
  private readonly root: Prisma.TransactionClient;

  constructor(config: ConfigService<Env, true>) {
    super({
      adapter: new PrismaPg({
        connectionString: config.get('DATABASE_URL', { infer: true }),
      }),
    });
    this.root = this;
  }

  get db(): Prisma.TransactionClient {
    return this.transactions.getStore() ?? this.root;
  }

  transaction<T>(work: () => Promise<T>): Promise<T> {
    if (this.transactions.getStore()) {
      return work();
    }
    return this.$transaction((tx) => this.transactions.run(tx, work));
  }

  async onModuleInit(): Promise<void> {
    await this.$queryRaw`SELECT 1`;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.$disconnect();
  }
}
