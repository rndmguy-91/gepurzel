import { Module } from '@nestjs/common';
import { RemindersModule } from '../reminders/reminders.module';
import { ImportController } from './import.controller';
import { ImportService } from './import.service';

@Module({ imports: [RemindersModule], controllers: [ImportController], providers: [ImportService] })
export class ImportModule {}
