import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import type { Env } from './shared/infrastructure/config/env.schema.js';
import { setupSwagger } from './shared/presentation/openapi/setup-swagger.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableShutdownHooks();

  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const trustProxy = config.get('GATEHOUSE_TRUST_PROXY', { infer: true });
  if (trustProxy !== undefined) {
    app.set('trust proxy', trustProxy);
  }
  if (config.get('NODE_ENV', { infer: true }) !== 'production') {
    setupSwagger(app);
  }
  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
