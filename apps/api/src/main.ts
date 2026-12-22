import './config/load-env';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { APP_CONFIG } from './config/config.module';
import type { Env } from './config/env';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get<Env>(APP_CONFIG);

  app.setGlobalPrefix('api');
  // Hinter nginx/Coolify (Traefik): echte Client-IP aus X-Forwarded-For, nur von privaten Netzen
  app.set('trust proxy', 'loopback, uniquelocal');
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cookieParser());
  // Größere JSON-Anfragen nur so weit wie nötig: ICS-Import schickt die Datei (max. 2 MB) mit
  app.useBodyParser('json', { limit: '3mb' });
  // SIGTERM von Docker sauber behandeln: laufende Anfragen fertig, DB-Verbindung schließen
  app.enableShutdownHooks();

  await app.listen(config.PORT, '0.0.0.0');
  Logger.log(`API läuft auf Port ${config.PORT} (Version ${config.APP_VERSION})`, 'Bootstrap');
}

void bootstrap();
