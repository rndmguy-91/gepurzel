import { ConflictException, Injectable } from '@nestjs/common';
import { createMemberSchema, type CreateMemberInput, type Member } from '@gepurzel/shared';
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

  async createMember(householdId: string, raw: CreateMemberInput): Promise<Member> {
    const input = createMemberSchema.parse(raw);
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
}
