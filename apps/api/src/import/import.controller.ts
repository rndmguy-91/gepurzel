import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  icsImportSchema,
  type IcsImportInput,
  type IcsImportResult,
  type IcsPreview,
  type ImportSourceDto,
} from '@gepurzel/shared';
import { CurrentAuth, type AuthContext } from '../auth/auth-context';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ImportService } from './import.service';

/** Datenimport des aktiven Haushalts (zunächst ICS-Kalenderdateien) */
@Controller('import')
export class ImportController {
  constructor(private readonly imports: ImportService) {}

  @Get('sources')
  sources(@CurrentAuth() auth: AuthContext): Promise<ImportSourceDto[]> {
    return this.imports.sources(auth.household.id);
  }

  /** Vorschau: liest die Datei und zeigt, was passieren würde – schreibt nichts */
  @Post('ics/preview')
  @HttpCode(200)
  preview(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(icsImportSchema)) body: IcsImportInput,
  ): Promise<IcsPreview> {
    return this.imports.preview(auth.household.id, body);
  }

  /** Import nach ausdrücklicher Bestätigung */
  @Post('ics')
  commit(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(icsImportSchema)) body: IcsImportInput,
  ): Promise<IcsImportResult> {
    return this.imports.commit(auth.household.id, auth.user.id, body);
  }
}
