import { Global, Inject, Module } from '@nestjs/common';
import { parseEnv, type Env } from './env';

export const APP_CONFIG = Symbol('APP_CONFIG');

/** Kurzform für die Injektion der geprüften Konfiguration: `constructor(@InjectConfig() config: Env)` */
export const InjectConfig = () => Inject(APP_CONFIG);

@Global()
@Module({
  providers: [{ provide: APP_CONFIG, useFactory: (): Env => parseEnv(process.env) }],
  exports: [APP_CONFIG],
})
export class ConfigModule {}
