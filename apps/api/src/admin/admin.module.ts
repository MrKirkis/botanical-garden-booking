import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { AdminBookingsController } from './admin-bookings.controller'
import { AdminSchedulesController, AdminSlotCandidatesController } from './admin-schedules.controller'
import { AdminDateBlocksController } from './admin-date-blocks.controller'
import { AdminController } from './admin.controller'

@Module({
  imports: [AuthModule],
  controllers: [
    AdminController,
    AdminBookingsController,
    AdminSchedulesController,
    AdminSlotCandidatesController,
    AdminDateBlocksController,
  ],
})
export class AdminModule {}
