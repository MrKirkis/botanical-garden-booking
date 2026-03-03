import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common'
import { Prisma, TourSchedule } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { AdminGuard } from '../auth/admin.guard'
import { CalendarQueryDto } from './dto/calendar.dto'
import { parseDateOnlyOrThrow } from '../common/date-utils'

@Controller('api/admin/calendar')
@UseGuards(AdminGuard)
export class AdminCalendarController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getCalendar(@Query() query: CalendarQueryDto) {
    const from = parseDateOnlyOrThrow(query.from)
    const to = parseDateOnlyOrThrow(query.to)
    to.setHours(23, 59, 59, 999)

    if (to.getTime() < from.getTime()) {
      throw new BadRequestException('to must be greater or equal to from')
    }

    const slotsWhere: Prisma.TourScheduleWhereInput = {
      date: { gte: from, lte: to },
    }
    if (query.tourTypeId) slotsWhere.tourTypeId = query.tourTypeId

    const blocksWhere: Prisma.DateBlockWhereInput = {
      date: { gte: from, lte: to },
    }
    if (query.tourTypeId) {
      blocksWhere.OR = [{ tourTypeId: null }, { tourTypeId: query.tourTypeId }]
    }

    const [slots, dateBlocks] = await Promise.all([
      this.prisma.tourSchedule.findMany({
        where: slotsWhere,
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        include: { tourType: { select: { id: true, name: true } } },
      }),
      this.prisma.dateBlock.findMany({
        where: blocksWhere,
        orderBy: [{ date: 'asc' }],
        include: { tourType: { select: { id: true, name: true } } },
      }),
    ])

    return {
      slots: slots.map((slot: TourSchedule & { tourType: { id: number; name: string } }) => ({
        id: slot.id,
        date: slot.date,
        startTime: slot.startTime,
        capacity: slot.capacity,
        bookedCount: slot.bookedCount,
        priceBase: Number(slot.priceBase),
        tourType: slot.tourType,
      })),
      dateBlocks: dateBlocks.map((block) => ({
        id: block.id,
        date: block.date,
        tourTypeId: block.tourTypeId,
        reason: block.reason,
        isActive: block.isActive,
        tourType: block.tourType,
      })),
    }
  }
}
