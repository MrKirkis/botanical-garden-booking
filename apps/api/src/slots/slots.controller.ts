import { BadRequestException, Controller, Get, Query } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Controller('api/slots')
export class SlotsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getSlots(@Query('date') date?: string, @Query('tourTypeId') tourTypeIdRaw?: string) {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException('Invalid query params')
    }

    const tourTypeId = Number(tourTypeIdRaw)
    if (!Number.isInteger(tourTypeId) || tourTypeId < 1) {
      throw new BadRequestException('Invalid query params')
    }

    const start = new Date(`${date}T00:00:00.000`)
    const end = new Date(`${date}T23:59:59.999`)

    const rows = await this.prisma.tourSchedule.findMany({
      where: {
        tourTypeId,
        date: { gte: start, lte: end },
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
