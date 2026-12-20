import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { Health } from '@gepurzel/shared';
import { Public } from '../auth/public.decorator';
import { InjectConfig } from '../config/config.module';
import type { Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';

@Public()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    @InjectConfig() private readonly config: Env,
  ) {}

  /** Liveness: der Prozess läuft. Ohne Datenbankzugriff. */
  @Get('live')
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  /**
   * Readiness: Prozess läuft und die Datenbank ist erreichbar.
   * Docker/Coolify nutzen diesen Endpunkt, bevor sie auf den neuen Container umschalten.
   */
  @Get()
  async check(@Res({ passthrough: true }) res: Response): Promise<Health> {
    let database: Health['database'] = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'error';
    }
    const status = database === 'ok' ? 'ok' : 'error';
    res.status(status === 'ok' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status,
      database,
      version: this.config.APP_VERSION,
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}
