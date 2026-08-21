import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ConfigService } from './config/config.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  app.enableCors({
    origin:
      config.config.corsOrigin === '*'
        ? true
        : config.config.corsOrigin.split(','),
    credentials: true,
  });
  app.enableShutdownHooks();

  await app.listen(config.config.port, '0.0.0.0');
  Logger.log(
    `${config.config.appName} API listening on port ${config.config.port}`,
    'Bootstrap',
  );
}

bootstrap().catch((error: unknown) => {
  Logger.error(
    'Failed to start API',
    error instanceof Error ? error.stack : String(error),
    'Bootstrap',
  );
  process.exit(1);
});
