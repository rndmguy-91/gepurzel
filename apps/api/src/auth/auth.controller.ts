import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  changePasswordSchema,
  loginSchema,
  setupSchema,
  updateProfileSchema,
  type AuthStatus,
  type ChangePasswordInput,
  type LoginInput,
  type Me,
  type SetupInput,
  type UpdateProfileInput,
} from '@gepurzel/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { InjectConfig } from '../config/config.module';
import type { Env } from '../config/env';
import { CurrentAuth, type AuthContext } from './auth-context';
import { AuthService } from './auth.service';
import { LoginRateLimiter } from './login-rate-limiter';
import { Public } from './public.decorator';
import { SESSION_COOKIE } from './session-token';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly limiter: LoginRateLimiter,
    @InjectConfig() private readonly config: Env,
  ) {}

  @Public()
  @Get('status')
  status(): Promise<AuthStatus> {
    return this.auth.status();
  }

  @Public()
  @Post('setup')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setup(
    @Body(new ZodValidationPipe(setupSchema)) body: SetupInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const { token } = await this.auth.setup(body);
    this.setSessionCookie(res, token);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.NO_CONTENT)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const key = `${body.email}|${req.ip ?? 'unknown'}`;
    if (this.limiter.isBlocked(key)) {
      throw new HttpException(
        'Zu viele Fehlversuche. Bitte in 15 Minuten erneut versuchen.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    try {
      const { token } = await this.auth.login(body);
      this.limiter.reset(key);
      this.setSessionCookie(res, token);
    } catch (error) {
      this.limiter.registerFailure(key);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentAuth() auth: AuthContext,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(auth.sessionId);
    res.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }

  @Get('me')
  me(@CurrentAuth() auth: AuthContext): Me {
    return this.auth.toMe(auth);
  }

  /** Eigenes Profil ändern: Name, E-Mail, Emoji des Avatars */
  @Patch('me')
  @HttpCode(204)
  async updateMe(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfileInput,
  ): Promise<void> {
    await this.auth.updateProfile(auth.user.id, body);
  }

  /** Eigenes Passwort ändern; andere Geräte werden abgemeldet */
  @Post('password')
  @HttpCode(204)
  async changePassword(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordInput,
  ): Promise<void> {
    await this.auth.changePassword(auth.user.id, auth.sessionId, body);
  }

  private setSessionCookie(res: Response, token: string): void {
    res.cookie(SESSION_COOKIE, token, { ...this.cookieOptions(), maxAge: this.auth.sessionTtlMs });
  }

  private cookieOptions() {
    return {
      httpOnly: true,
      secure: this.config.COOKIE_SECURE,
      sameSite: 'lax' as const,
      path: '/',
    };
  }
}
