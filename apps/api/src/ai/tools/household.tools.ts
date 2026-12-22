import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { defineTool, type ToolSet } from './tool.types';

/** Haushalt: wer gehört dazu (für „für Jannik“, „für uns beide“) */
@Injectable()
export class HouseholdTools implements ToolSet {
  tools() {
    return [
      defineTool({
        name: 'list_household_members',
        description:
          'Mitglieder des Haushalts mit Namen. Nutzen, um Personen zu erkennen ("für Jannik", "für uns beide").',
        parameters: z.strictObject({}),
        kind: 'read',
        affects: [],
        execute: async (_params, ctx) => ({
          data: {
            members: ctx.members.map((m) => ({
              name: m.displayName,
              isYou: m.id === ctx.userId,
            })),
          },
        }),
      }),
    ];
  }
}
