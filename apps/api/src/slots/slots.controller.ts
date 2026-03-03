import { BadRequestException, Controller, Get, Query } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { dateKeyLocal, dayRangeLocal, parseDateOnlyOrThrow } from '../common/date-utils'

@Controller('api/slots')
export class SlotsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('available-dates')
  async getAvailableDates(@Query('tourTypeId') tourTypeIdRaw?: string, @Query('month') month?: string) {
    const tourTypeId = Number(tourTypeIdRaw)
    if (!Number.isInteger(tourTypeId) || tourTypeId < 1) {
      throw new BadRequestException('Invalid query params')
    }

    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      throw new BadRequestException('Invalid query params')
    }

    const [yearRaw, monthRaw] = month.split('-')
    const year = Number(yearRaw)
    const monthIndex = Number(monthRaw) - 1

    const start = new Date(year, monthIndex, 1, 0, 0, 0, 0)
    const end = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999)

    const rows = await this.prisma.tourSchedule.findMany({
      where: {
        tourTypeId,
        date: { gte: start, lte: end },
        tourType: { isActive: true },
      },
      select: { date: true },
      distinct: ['date'],
      orderBy: { date: 'asc' },
    })

    const blockedRows = await this.prisma.dateBlock.findMany({
      where: {
        isActive: true,
        date: { gte: start, lte: end },
        OR: [{ tourTypeId: null }, { tourTypeId }],
      },
      select: { date: true },
    })

    const blockedSet = new Set(blockedRows.map((row) => dateKeyLocal(row.date)))

    const items = rows
      .map((row) => dateKeyLocal(row.date))
      .filter((dateKey) => !blockedSet.has(dateKey))

    return { items }
  }

  @Get()
  async getSlots(@Query('date') date?: string, @Query('tourTypeId') tourTypeIdRaw?: string) {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException('Invalid query params')
    }

    const tourTypeId = Number(tourTypeIdRaw)
    if (!Number.isInteger(tourTypeId) || tourTypeId < 1) {
      throw new BadRequestException('Invalid query params')
    }

    parseDateOnlyOrThrow(date)
    const range = dayRangeLocal(date)

    const blocked = await this.prisma.dateBlock.findFirst({
      where: {
        isActive: true,
        date: { gte: range.start, lte: range.end },
        OR: [{ tourTypeId: null }, { tourTypeId }],
      },
      select: { id: true },
    })
    if (blocked) return { items: [] }

    const rows = await this.prisma.tourSchedule.findMany({
      where: {
        tourTypeId,
        date: { gte: range.start, lte: range.end },
        tourType: { isActive: true },
      },
      orderBy: { startTime: 'asc' },
      include: { tourType: true },
    })

    return {
      items: rows.map((slot) => ({
        scheduleId: slot.id,
        time: slot.startTime,
        maxSpots: slot.capacity,
        spots: Math.max(slot.capacity - slot.bookedCount, 0),
        priceBase: Number(slot.priceBase),
        tourType: { id: slot.tourType.id, name: slot.tourType.name },
      })),
    }
  }
}
