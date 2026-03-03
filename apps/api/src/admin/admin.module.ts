import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { AdminBookingsController } from './admin-bookings.controller'
import { AdminSchedulesController, AdminSlotCandidatesController } from './admin-schedules.controller'
import { AdminDateBlocksController } from './admin-date-blocks.controller'
import { AdminController } from './admin.controller'
import { AdminTourTypesController } from './admin-tour-types.controller'
import { AdminCalendarController } from './admin-calendar.controller'

@Module({
  imports: [AuthModule],
  controllers: [
    AdminController,
    AdminBookingsController,
    AdminSchedulesController,
    AdminSlotCandidatesController,
    AdminDateBlocksController,
    AdminTourTypesController,
    AdminCalendarController,
  ],
})
export class AdminModule {}
