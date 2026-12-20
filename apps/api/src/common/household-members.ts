import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';

/** Stellt sicher, dass alle IDs zu Personen dieses Haushalts gehören. */
export async function assertHouseholdMembers(
  prisma: PrismaService,
  householdId: string,
  userIds: string[],
): Promise<void> {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return;
  const count = await prisma.membership.count({ where: { householdId, userId: { in: unique } } });
  if (count !== unique.length) {
    throw new BadRequestException('Mindestens eine Person gehört nicht zu diesem Haushalt');
  }
}
