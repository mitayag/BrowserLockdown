import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import express from 'express';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/exceptions.filter';
import { ConfigService } from './config/config.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  // Canvas LTI launches POST form-encoded bodies (id_token + state).
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.enableCors({
    origin:
      config.config.corsOrigin === '*'
        ? true
        : config.config.corsOrigin.split(','),
    credentials: true,
  });

  // Strict input validation: strip unknown fields and reject extra properties.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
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
