import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import {
  changePasswordSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type AuthStatus,
  type LoginInput,
  type Me,
  type SetupInput,
  type UpdateProfileInput,
} from '@gepurzel/shared';
import { Prisma } from '../generated/prisma/client';
import { InjectConfig } from '../config/config.module';
import type { Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthContext } from './auth-context';
import { hashPassword, verifyPassword } from './password';
import { createSessionToken, hashSessionToken } from './session-token';

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  /** Wird geprüft, wenn es die E-Mail nicht gibt, damit die Antwortzeit nichts verrät. */
  private dummyHash?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    @InjectConfig() private readonly config: Env,
  ) {}

  get sessionTtlMs(): number {
    return this.config.SESSION_TTL_DAYS * DAY_MS;
  }

  async status(): Promise<AuthStatus> {
    const users = await this.prisma.user.count();
    return { setupRequired: users === 0 };
  }

  /** Ersteinrichtung: erstes Konto (OWNER) und Haushalt. Danach gesperrt. */
  async setup(input: SetupInput): Promise<{ token: string }> {
    const passwordHash = await hashPassword(input.password);
    const userId = await this.prisma.$transaction(
      async (tx) => {
        if ((await tx.user.count()) > 0) {
          throw new ConflictException('Die Ersteinrichtung wurde bereits abgeschlossen');
        }
        const household = await tx.household.create({ data: { name: input.householdName } });
        const user = await tx.user.create({
          data: {
            email: input.email,
            displayName: input.displayName,
            passwordHash,
            memberships: { create: { householdId: household.id, role: 'OWNER' } },
          },
        });
        return user.id;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return { token: await this.createSession(userId) };
  }

  async login(input: LoginInput): Promise<{ token: string }> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user) {
      this.dummyHash ??= hashPassword('dummy-password-for-timing');
      await verifyPassword(await this.dummyHash, input.password);
      throw new UnauthorizedException('E-Mail oder Passwort ist falsch');
    }
    if (!(await verifyPassword(user.passwordHash, input.password))) {
      throw new UnauthorizedException('E-Mail oder Passwort ist falsch');
    }
    return { token: await this.createSession(user.id) };
  }

  async logout(sessionId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { id: sessionId } });
  }

  /** Prüft das Cookie-Token. Verlängert die Sitzung höchstens einmal am Tag (gleitender Ablauf). */
  async resolveSession(token: string): Promise<AuthContext | null> {
    const sessionId = hashSessionToken(token);
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        user: {
          include: {
            memberships: { include: { household: true }, orderBy: { createdAt: 'asc' } },
          },
        },
      },
    });
    const now = Date.now();
    if (!session) return null;
    if (session.expiresAt.getTime() <= now) {
      await this.prisma.session.deleteMany({ where: { id: sessionId } });
      return null;
    }
    // Gewählter Haushalt der Sitzung, sonst (oder wenn die Person dort nicht mehr Mitglied ist)
    // der erste Haushalt der Person
    const memberships = session.user.memberships;
    const membership =
      memberships.find((m) => m.householdId === session.householdId) ?? memberships[0];
    if (!membership) return null;

    if (now - session.lastUsedAt.getTime() > DAY_MS) {
      await this.prisma.session.update({
        where: { id: sessionId },
        data: { lastUsedAt: new Date(now), expiresAt: new Date(now + this.sessionTtlMs) },
      });
    }

    return {
      sessionId,
      user: {
        id: session.user.id,
        email: session.user.email,
        displayName: session.user.displayName,
        emoji: session.user.emoji,
        accentColor: session.user.accentColor,
      },
      household: {
        id: membership.household.id,
        name: membership.household.name,
        role: membership.role,
      },
      households: memberships.map((m) => ({
        id: m.household.id,
        name: m.household.name,
        role: m.role,
      })),
    };
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<void> {
    const { displayName, email, emoji, accentColor } = updateProfileSchema.parse(input);
    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { displayName, email, emoji, accentColor },
      });
    } catch (error) {
      if (AuthService.isUniqueViolation(error)) {
        throw new ConflictException('Diese E-Mail-Adresse wird bereits verwendet');
      }
      throw error;
    }
  }

  /**
   * Neues Passwort setzen, wenn das bisherige stimmt. Andere Sitzungen (z. B. ein verlorenes
   * Handy) werden dabei abgemeldet, die aktuelle bleibt angemeldet.
   */
  async changePassword(userId: string, sessionId: string, input: ChangePasswordInput) {
    const { currentPassword, newPassword } = changePasswordSchema.parse(input);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(user.passwordHash, currentPassword))) {
      throw new UnauthorizedException('Das bisherige Passwort ist falsch');
    }
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.session.deleteMany({ where: { userId, id: { not: sessionId } } }),
    ]);
  }

  toMe(auth: AuthContext): Me {
    return { user: auth.user, household: auth.household, households: auth.households };
  }

  private async createSession(userId: string): Promise<string> {
    const token = createSessionToken();
    await this.prisma.session.create({
      data: {
        id: hashSessionToken(token),
        userId,
        expiresAt: new Date(Date.now() + this.sessionTtlMs),
      },
    });
    // Gelegentlich abgelaufene Sitzungen aufräumen
    if (Math.random() < 0.05) {
      await this.prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    }
    return token;
  }

  /** Für Fehlerbehandlung bei doppelter E-Mail (Prisma-Fehlercode P2002). */
  static isUniqueViolation(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  }
}
