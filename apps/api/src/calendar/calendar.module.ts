import { Module } from '@nestjs/common';
import { GoogleModule } from '../google/google.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [GoogleModule],
  controllers: [EventsController],
  providers: [EventsService],
})
export class CalendarModule {}
