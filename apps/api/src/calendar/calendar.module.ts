import { Module } from '@nestjs/common';
import { GoogleModule } from '../google/google.module';
import { RemindersModule } from '../reminders/reminders.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [GoogleModule, RemindersModule],
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})
export class CalendarModule {}
