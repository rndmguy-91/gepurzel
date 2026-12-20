import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Controller, Delete, Get, HttpCode, Logger, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { GoogleStatus } from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { InjectConfig } from '../config/config.module';
import type { Env } from '../config/env';
import { GoogleService } from './google.service';

const STATE_COOKIE = 'gp_google_state';

function sameState(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

@Controller('integrations/google')
export class GoogleController {
  private readonly logger = new Logger(GoogleController.name);

  constructor(
    private readonly google: GoogleService,
    @InjectConfig() private readonly config: Env,
  ) {}

  @Get()
  status(@CurrentAuth() auth: AuthContext): Promise<GoogleStatus> {
    return this.google.status(auth.user.id);
  }

  /** Startet die einmalige Anmeldung bei Google (Weiterleitung im Browser). */
  @Get('connect')
  connect(@Res() res: Response): void {
    const state = randomBytes(24).toString('base64url');
    const url = this.google.authUrl(state);
    res.cookie(STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.COOKIE_SECURE,
      path: '/api/integrations/google',
      maxAge: 10 * 60_000,
    });
    res.redirect(url);
  }

  /** Google leitet nach der Zustimmung hierher zurück. */
  @Get('callback')
  async callback(
    @CurrentAuth() auth: AuthContext,
    @Req() req: Request,
    @Res() res: Response,
    @Query('code') code?: string,
    @Query('state') state?: string,
    @Query('error') error?: string,
  ): Promise<void> {
    const cookies = req.cookies as Record<string, string | undefined>;
    res.clearCookie(STATE_COOKIE, { path: '/api/integrations/google' });
    if (error || !code || !sameState(state, cookies[STATE_COOKIE])) {
      res.redirect('/einstellungen?google=abgebrochen');
      return;
    }
    try {
      await this.google.connect(auth.user.id, auth.household.id, code);
      res.redirect('/einstellungen?google=verbunden');
    } catch (err) {
      this.logger.warn(`Google-Verbindung fehlgeschlagen: ${String(err)}`);
      res.redirect('/einstellungen?google=fehler');
    }
  }

  @Post('sync')
  @HttpCode(204)
  async sync(@CurrentAuth() auth: AuthContext): Promise<void> {
    await this.google.syncUser(auth.user.id);
  }

  @Delete()
  @HttpCode(204)
  async disconnect(@CurrentAuth() auth: AuthContext): Promise<void> {
    await this.google.disconnect(auth.user.id);
  }
}
