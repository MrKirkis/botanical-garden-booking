import { Module } from '@nestjs/common'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { PrismaModule } from './prisma/prisma.module'
import { AuthModule } from './auth/auth.module'
import { ToursModule } from './tours/tours.module'
import { SlotsModule } from './slots/slots.module'
import { BookingsModule } from './bookings/bookings.module'
import { AdminModule } from './admin/admin.module'

@Module({
  imports: [PrismaModule, AuthModule, ToursModule, SlotsModule, BookingsModule, AdminModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
