import {
  BadRequestException,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { GoogleStatus } from '@gepurzel/shared';
import { InjectConfig } from '../config/config.module';
import { isGoogleConfigured, type Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { RemindersService } from '../reminders/reminders.service';
import {
  buildAuthUrl,
  deleteEvent,
  exchangeCode,
  fromGoogleEvent,
  GoogleAuthError,
  insertEvent,
  listEvents,
  patchEvent,
  refreshAccessToken,
  revokeToken,
  toGoogleEvent,
  type EventFields,
  type GoogleCredentials,
} from './google-api';
import { decryptToken, encryptToken } from './token-crypto';

const SYNC_INTERVAL_MS = 15 * 60_000;
const SYNC_PAST_DAYS = 60;
const SYNC_FUTURE_DAYS = 365;

type Connection = {
  id: string;
  userId: string;
  householdId: string;
  refreshTokenEnc: string;
  calendarId: string;
};

/**
 * Google Kalender: einmal verbinden, danach dauerhaft.
 * Das Refresh-Token liegt verschlüsselt in der Datenbank; die App holt sich damit selbst
 * neue Zugangstokens, ohne dass sich jemand erneut anmelden muss.
 */
@Injectable()
export class GoogleService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(GoogleService.name);
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly prisma: PrismaService,
    @InjectConfig() private readonly config: Env,
    private readonly reminders: RemindersService,
  ) {}

  get configured(): boolean {
    return isGoogleConfigured(this.config);
  }

  private get credentials(): GoogleCredentials {
    if (!this.configured) throw new BadRequestException('Google Kalender ist nicht eingerichtet');
    return {
      clientId: this.config.GOOGLE_CLIENT_ID!,
      clientSecret: this.config.GOOGLE_CLIENT_SECRET!,
      redirectUrl: this.config.GOOGLE_REDIRECT_URL!,
    };
  }

  private get key(): string {
    return this.config.TOKEN_ENCRYPTION_KEY!;
  }

  onModuleInit(): void {
    if (!this.configured || this.config.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.syncAll(), SYNC_INTERVAL_MS);
    this.timer.unref();
    setTimeout(() => void this.syncAll(), 10_000).unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  async status(userId: string): Promise<GoogleStatus> {
    const connection = await this.prisma.googleConnection.findUnique({ where: { userId } });
    return {
      configured: this.configured,
      connected: Boolean(connection),
      email: connection?.googleEmail ?? null,
      lastSyncedAt: connection?.lastSyncedAt?.toISOString() ?? null,
      error: connection?.syncError ?? null,
    };
  }

  authUrl(state: string): string {
    return buildAuthUrl(this.credentials, state);
  }

  async connect(userId: string, householdId: string, code: string): Promise<void> {
    const tokens = await exchangeCode(this.credentials, code);
    const data = {
      householdId,
      googleEmail: tokens.email,
      refreshTokenEnc: encryptToken(tokens.refreshToken, this.key),
      syncError: null,
    };
    const connection = await this.prisma.googleConnection.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    await this.sync(connection);
  }

  async disconnect(userId: string): Promise<void> {
    const connection = await this.prisma.googleConnection.findUnique({ where: { userId } });
    if (!connection) return;
    if (this.configured) {
      await revokeToken(decryptToken(connection.refreshTokenEnc, this.key));
    }
    // In der App angelegte Termine bleiben erhalten, nur importierte verschwinden
    await this.prisma.calendarEvent.updateMany({
      where: { googleConnectionId: connection.id, createdById: { not: null } },
      data: { googleConnectionId: null, googleEventId: null },
    });
    await this.prisma.googleConnection.delete({ where: { id: connection.id } });
  }

  async syncUser(userId: string): Promise<void> {
    const connection = await this.prisma.googleConnection.findUnique({ where: { userId } });
    if (!connection) throw new BadRequestException('Kein Google Kalender verbunden');
    await this.sync(connection);
  }

  async syncAll(): Promise<void> {
    const connections = await this.prisma.googleConnection.findMany();
    for (const connection of connections) {
      await this.sync(connection).catch(() => undefined);
    }
  }

  private async accessToken(connection: Connection): Promise<string> {
    try {
      return await refreshAccessToken(
        this.credentials,
        decryptToken(connection.refreshTokenEnc, this.key),
      );
    } catch (error) {
      await this.recordError(connection.id, error);
      throw error;
    }
  }

  private async recordError(connectionId: string, error: unknown): Promise<void> {
    const message =
      error instanceof GoogleAuthError
        ? error.message
        : 'Abgleich mit Google ist fehlgeschlagen. Wird automatisch erneut versucht.';
    this.logger.warn(`Google-Abgleich fehlgeschlagen: ${String(error)}`);
    await this.prisma.googleConnection
      .update({ where: { id: connectionId }, data: { syncError: message } })
      .catch(() => undefined);
  }

  /** Holt die Termine des Zeitraums und gleicht sie mit der Datenbank ab. */
  async sync(connection: Connection): Promise<void> {
    const accessToken = await this.accessToken(connection);
    const now = Date.now();
    const from = new Date(now - SYNC_PAST_DAYS * 86_400_000);
    const to = new Date(now + SYNC_FUTURE_DAYS * 86_400_000);
    try {
      const events = await listEvents(accessToken, connection.calendarId, from, to);
      const seen: string[] = [];
      for (const googleEvent of events) {
        const fields = fromGoogleEvent(googleEvent, this.config.APP_TIMEZONE);
        if (!fields) continue;
        seen.push(googleEvent.id);
        await this.prisma.calendarEvent.upsert({
          where: {
            googleConnectionId_googleEventId: {
              googleConnectionId: connection.id,
              googleEventId: googleEvent.id,
            },
          },
          create: {
            ...fields,
            householdId: connection.householdId,
            participantIds: [connection.userId],
            googleConnectionId: connection.id,
            googleEventId: googleEvent.id,
          },
          update: fields,
        });
      }
      // Erinnerungen wandern mit verschobenen Terminen mit
      await this.reminders.recompute(this.prisma, {
        event: { googleConnectionId: connection.id },
      });
      // In Google gelöschte Termine auch hier entfernen
      await this.prisma.calendarEvent.deleteMany({
        where: {
          googleConnectionId: connection.id,
          googleEventId: { notIn: seen },
          startsAt: { gte: from, lte: to },
        },
      });
      await this.prisma.googleConnection.update({
        where: { id: connection.id },
        data: { lastSyncedAt: new Date(), syncError: null },
      });
    } catch (error) {
      await this.recordError(connection.id, error);
      throw error;
    }
  }

  /** Legt einen Termin im Google Kalender der Person an. Liefert die Verknüpfung oder null. */
  async pushCreate(
    userId: string,
    fields: EventFields,
  ): Promise<{ googleConnectionId: string; googleEventId: string } | null> {
    if (!this.configured) return null;
    const connection = await this.prisma.googleConnection.findUnique({ where: { userId } });
    if (!connection) return null;
    const token = await this.accessToken(connection);
    const created = await insertEvent(
      token,
      connection.calendarId,
      toGoogleEvent(fields, this.config.APP_TIMEZONE),
    );
    return { googleConnectionId: connection.id, googleEventId: created.id };
  }

  async pushUpdate(
    connectionId: string,
    googleEventId: string,
    fields: EventFields,
  ): Promise<void> {
    if (!this.configured) return;
    const connection = await this.prisma.googleConnection.findUnique({
      where: { id: connectionId },
    });
    if (!connection) return;
    const token = await this.accessToken(connection);
    await patchEvent(
      token,
      connection.calendarId,
      googleEventId,
      toGoogleEvent(fields, this.config.APP_TIMEZONE),
    );
  }

  async pushDelete(connectionId: string, googleEventId: string): Promise<void> {
    if (!this.configured) return;
    const connection = await this.prisma.googleConnection.findUnique({
      where: { id: connectionId },
    });
    if (!connection) return;
    const token = await this.accessToken(connection);
    await deleteEvent(token, connection.calendarId, googleEventId);
  }
}
