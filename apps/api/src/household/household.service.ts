import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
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
      return { id: user.id, email: user.email, displayName: user.displayName, role: input.role };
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
}
