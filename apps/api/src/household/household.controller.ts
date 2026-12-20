import { Body, Controller, Get, Post } from '@nestjs/common';
import { createMemberSchema, type CreateMemberInput, type Member } from '@gepurzel/shared';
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
}
