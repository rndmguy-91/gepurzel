import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  createHouseholdSchema,
  createMemberSchema,
  type CreateHouseholdInput,
  type CreateMemberInput,
  type Member,
} from '@gepurzel/shared';
import { AuthService } from '../auth/auth.service';
import { hashPassword } from '../auth/password';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HouseholdService {
  constructor(private readonly prisma: PrismaService) {}

  async listMembers(householdId: string): Promise<Member[]> {
    const memberships = await this.prisma.membership.findMany({
      where: { householdId },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
    });
    return memberships.map((m) => ({
      id: m.user.id,
      email: m.user.email,
      displayName: m.user.displayName,
      emoji: m.user.emoji,
      role: m.role,
    }));
  }

  /**
   * Person hinzufügen: vorhandenes Konto (gleiche E-Mail, z. B. aus einem anderen Haushalt)
   * wird Mitglied, sonst entsteht ein neues Konto mit Startpasswort.
   */
  async createMember(householdId: string, raw: CreateMemberInput): Promise<Member> {
    const input = createMemberSchema.parse(raw);
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      const already = await this.prisma.membership.findUnique({
        where: { userId_householdId: { userId: existing.id, householdId } },
      });
      if (already) throw new ConflictException('Diese Person gehört schon zum Haushalt');
      await this.prisma.membership.create({
        data: { userId: existing.id, householdId, role: input.role },
      });
      return {
        id: existing.id,
        email: existing.email,
        displayName: existing.displayName,
        emoji: existing.emoji,
        role: input.role,
      };
    }
    if (!input.password) {
      throw new BadRequestException('Für ein neues Konto bitte ein Startpasswort angeben');
    }
    const passwordHash = await hashPassword(input.password);
    try {
      const user = await this.prisma.user.create({
        data: {
          email: input.email,
          displayName: input.displayName,
          passwordHash,
          memberships: { create: { householdId, role: input.role } },
        },
      });
      return {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        emoji: user.emoji,
        role: input.role,
      };
    } catch (error) {
      if (AuthService.isUniqueViolation(error)) {
        throw new ConflictException('Diese E-Mail-Adresse wird bereits verwendet');
      }
      throw error;
    }
  }

  /** Wechselt den Haushalt der aktuellen Sitzung; nur in eigene Haushalte. */
  async switchHousehold(sessionId: string, userId: string, householdId: string): Promise<void> {
    const membership = await this.prisma.membership.findUnique({
      where: { userId_householdId: { userId, householdId } },
    });
    if (!membership) throw new ForbiddenException('Du gehörst nicht zu diesem Haushalt');
    await this.prisma.session.update({ where: { id: sessionId }, data: { householdId } });
  }

  /** Legt einen neuen Haushalt an (Person wird OWNER) und wechselt die Sitzung hinein. */
  async createHousehold(
    sessionId: string,
    userId: string,
    raw: CreateHouseholdInput,
  ): Promise<void> {
    const input = createHouseholdSchema.parse(raw);
    await this.prisma.$transaction(async (tx) => {
      const household = await tx.household.create({
        data: { name: input.name, memberships: { create: { userId, role: 'OWNER' } } },
      });
      await tx.session.update({ where: { id: sessionId }, data: { householdId: household.id } });
    });
  }

  /**
   * Einen Haushalt verlassen. Nicht möglich, wenn es der letzte eigene Haushalt ist (sonst
   * wäre die Person ohne Haushalt), wenn sonst niemand mehr dabei wäre (die Daten blieben
   * verwaist) oder wenn sonst niemand den Haushalt verwaltet.
   */
  async leaveHousehold(userId: string, householdId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const memberships = await tx.membership.findMany({ where: { userId } });
      const membership = memberships.find((m) => m.householdId === householdId);
      if (!membership) throw new NotFoundException('Du gehörst nicht zu diesem Haushalt');
      if (memberships.length === 1) {
        throw new BadRequestException(
          'Das ist dein einziger Haushalt. Lege vorher einen neuen an oder lass dich einladen.',
        );
      }
      const others = await tx.membership.findMany({
        where: { householdId, userId: { not: userId } },
      });
      if (others.length === 0) {
        throw new BadRequestException(
          'Du bist die einzige Person in diesem Haushalt. Er kann nicht verlassen werden.',
        );
      }
      if (membership.role === 'OWNER' && !others.some((m) => m.role === 'OWNER')) {
        throw new BadRequestException(
          'Du verwaltest diesen Haushalt als Einzige(r). Er braucht weiterhin jemanden, der ihn verwaltet.',
        );
      }
      await tx.membership.delete({ where: { userId_householdId: { userId, householdId } } });
      // Sitzungen, die gerade in diesem Haushalt sind, fallen auf den ersten Haushalt zurück
      await tx.session.updateMany({ where: { userId, householdId }, data: { householdId: null } });
    });
  }
}
