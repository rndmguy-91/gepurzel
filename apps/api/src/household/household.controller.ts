import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  createHouseholdSchema,
  createMemberSchema,
  switchHouseholdSchema,
  type CreateHouseholdInput,
  type CreateMemberInput,
  type Member,
  type SwitchHouseholdInput,
} from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { Roles } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { HouseholdService } from './household.service';

@Controller('household')
export class HouseholdController {
  constructor(private readonly household: HouseholdService) {}

  @Get('members')
  members(@CurrentAuth() auth: AuthContext): Promise<Member[]> {
    return this.household.listMembers(auth.household.id);
  }

  @Roles('OWNER')
  @Post('members')
  createMember(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(createMemberSchema)) body: CreateMemberInput,
  ): Promise<Member> {
    return this.household.createMember(auth.household.id, body);
  }

  /** Wechselt den Haushalt dieser Sitzung; danach /auth/me neu laden. */
  @Post('switch')
  @HttpCode(204)
  async switch(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(switchHouseholdSchema)) body: SwitchHouseholdInput,
  ): Promise<void> {
    await this.household.switchHousehold(auth.sessionId, auth.user.id, body.householdId);
  }

  /** Neuer Haushalt (jede angemeldete Person darf einen anlegen); die Sitzung wechselt hinein. */
  @Post('new')
  @HttpCode(204)
  async create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(createHouseholdSchema)) body: CreateHouseholdInput,
  ): Promise<void> {
    await this.household.createHousehold(auth.sessionId, auth.user.id, body);
  }

  /** Diesen oder einen anderen eigenen Haushalt verlassen */
  @Post('leave')
  @HttpCode(204)
  async leave(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(switchHouseholdSchema)) body: SwitchHouseholdInput,
  ): Promise<void> {
    await this.household.leaveHousehold(auth.user.id, body.householdId);
  }
}
