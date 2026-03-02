import { BadRequestException, Body, Controller, Get, Param, Patch, Query, Req, UseGuards, NotFoundException, ConflictException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { AdminGuard } from '../auth/admin.guard'

@Controller('api/admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me')
  me(@Req() req: any) {
    return {
      user: {
        id: req.user.sub,
        email: req.user.email,
        role: req.user.role,
      },
    }
  }

  @Get('bookings')
  async bookings(@Query('status') status?: string, @Query('date') date?: string) {
    const where: any = {}

    if (status && ['PENDING', 'CONFIRMED', 'CANCELED'].includes(status)) {
      where.status = status
    }

    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException('Invalid query params')
      where.schedule = {
        date: {
          gte: new Date(`${date}T00:00:00.000`),
          lte: new Date(`${date}T23:59:59.999`),
        },
      }
    }

    const items = await this.prisma.booking.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      include: { schedule: { include: { tourType: true } } },
      take: 500,
    })

    return { items }
  }

  @Patch('bookings/:id')
  async updateBookingStatus(@Param('id') id: string, @Body() body: { status?: string }) {
    if (!body?.status || !['PENDING', 'CONFIRMED', 'CANCELED'].includes(body.status)) {
      throw new BadRequestException('Invalid payload')
    }

    const item = await this.prisma.booking.update({
      where: { id },
      data: { status: body.status as any },
      include: { schedule: { include: { tourType: true } } },
    }).catch(() => null)

    if (!item) throw new NotFoundException('Booking not found')
    return { item }
  }

  @Get('schedules')
  async schedules(@Query('date') date?: string, @Query('tourTypeId') tourTypeIdRaw?: string) {
    const where: any = {}

    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException('Invalid query params')
      where.date = {
        gte: new Date(`${date}T00:00:00.000`),
        lte: new Date(`${date}T23:59:59.999`),
      }
    }

    if (tourTypeIdRaw) {
      const tourTypeId = Number(tourTypeIdRaw)
      if (!Number.isInteger(tourTypeId) || tourTypeId < 1) throw new BadRequestException('Invalid query params')
      where.tourTypeId = tourTypeId
    }

    const items = await this.prisma.tourSchedule.findMany({
      where,
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      include: { tourType: true },
      take: 1000,
    })

    return { items }
  }

  @Patch('schedules/:id')
  async updateSchedule(@Param('id') id: string, @Body() body: { capacity?: number; priceBase?: number }) {
    const capacity = Number(body?.capacity)
    const priceBase = Number(body?.priceBase)

    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000 || !Number.isFinite(priceBase) || priceBase < 0 || priceBase > 100000) {
      throw new BadRequestException('Invalid payload')
    }

    const existing = await this.prisma.tourSchedule.findUnique({ where: { id } })
    if (!existing) throw new NotFoundException('Schedule not found')
    if (capacity < existing.bookedCount) throw new ConflictException('Capacity cannot be less than booked count')

    const item = await this.prisma.tourSchedule.update({
      where: { id },
      data: { capacity, priceBase },
      include: { tourType: true },
    })

    return { item }
  }
}
