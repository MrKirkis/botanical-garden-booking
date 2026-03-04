import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { AdminGuard } from '../auth/admin.guard'
import {
  BulkCopyWeekDto,
  BulkRangeCreateDto,
  CreateScheduleDto,
  SchedulesQueryDto,
  SlotCandidatesQueryDto,
  UpdateScheduleDto,
} from './dto/schedules.dto'
import { DeleteDayQueryDto, DeleteRangeQueryDto } from './dto/day-management.dto'
import {
  addDays,
  dateKeyLocal,
  dayRangeLocal,
  enumerateDays,
  isTimeFormatValid,
  parseDateOnlyOrThrow,
  weekRangeFromMonday,
  weekdayMonBased,
} from '../common/date-utils'

@Controller('api/admin/schedules')
@UseGuards(AdminGuard)
export class AdminSchedulesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async schedules(@Query() query: SchedulesQueryDto) {
    const where: Prisma.TourScheduleWhereInput = {}

    if (query.date) {
      const range = dayRangeLocal(query.date)
      where.date = { gte: range.start, lte: range.end }
    }
    if (query.tourTypeId) where.tourTypeId = query.tourTypeId

    const items = await this.prisma.tourSchedule.findMany({
      where,
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      include: { tourType: true },
      take: 1000,
    })

    return { items }
  }

  @Post()
  async createSchedule(@Body() body: CreateScheduleDto) {
    const date = parseDateOnlyOrThrow(body.date)
    await this.assertDateNotBlocked(date, body.tourTypeId)

    try {
      const item = await this.prisma.tourSchedule.create({
        data: {
          date,
          startTime: body.startTime,
          tourTypeId: body.tourTypeId,
          capacity: body.capacity,
          priceBase: body.priceBase,
          isWeekend: [0, 6].includes(date.getDay()),
        },
        include: { tourType: true },
      })
      return { item }
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        throw new ConflictException('Schedule already exists')
      }
      throw error
    }
  }

  @Patch(':id')
  async updateSchedule(@Param('id') id: string, @Body() body: UpdateScheduleDto) {
    const existing = await this.prisma.tourSchedule.findUnique({ where: { id } })
    if (!existing) throw new NotFoundException('Schedule not found')
    if (body.capacity < existing.bookedCount) throw new ConflictException('Capacity cannot be less than booked count')

    const item = await this.prisma.tourSchedule.update({
      where: { id },
      data: { capacity: body.capacity, priceBase: body.priceBase },
      include: { tourType: true },
    })

    return { item }
  }

  @Delete('by-date')
  async deleteByDate(@Query() query: DeleteDayQueryDto) {
    const removeBlocks = query.removeBlocks ?? true
    const range = dayRangeLocal(query.date)

    const result = await this.prisma.$transaction(async (tx) => {
      const schedules = await tx.tourSchedule.findMany({
        where: { date: { gte: range.start, lte: range.end } },
        select: { id: true },
      })
      const scheduleIds = schedules.map((row) => row.id)

      let canceledBookingsCount = 0
      if (scheduleIds.length > 0) {
        const canceled = await tx.booking.updateMany({
          where: {
            scheduleId: { in: scheduleIds },
            status: { in: ['PENDING', 'CONFIRMED'] },
          },
          data: { status: 'CANCELED' },
        })
        canceledBookingsCount = canceled.count

        await tx.booking.deleteMany({
          where: { scheduleId: { in: scheduleIds } },
        })
      }

      const deletedSchedules = await tx.tourSchedule.deleteMany({
        where: { date: { gte: range.start, lte: range.end } },
      })

      const deletedDateBlocks = removeBlocks
        ? await tx.dateBlock.deleteMany({ where: { date: { gte: range.start, lte: range.end } } })
        : { count: 0 }

      return {
        date: query.date,
        deletedSchedulesCount: deletedSchedules.count,
        canceledBookingsCount,
        deletedDateBlocksCount: deletedDateBlocks.count,
      }
    })

    return result
  }

  @Delete('by-range')
  async deleteByRange(@Query() query: DeleteRangeQueryDto) {
    const removeBlocks = query.removeBlocks ?? true
    const from = parseDateOnlyOrThrow(query.from)
    const to = parseDateOnlyOrThrow(query.to)
    to.setHours(23, 59, 59, 999)

    if (to.getTime() < from.getTime()) {
      throw new BadRequestException('to must be greater or equal to from')
    }

    const daysCount = enumerateDays(from, to).length
    if (daysCount > 31) {
      throw new BadRequestException('Maximum range is 31 days')
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const schedules = await tx.tourSchedule.findMany({
        where: { date: { gte: from, lte: to } },
        select: { id: true },
      })
      const scheduleIds = schedules.map((row) => row.id)

      let canceledBookingsCount = 0
      if (scheduleIds.length > 0) {
        const canceled = await tx.booking.updateMany({
          where: {
            scheduleId: { in: scheduleIds },
            status: { in: ['PENDING', 'CONFIRMED'] },
          },
          data: { status: 'CANCELED' },
        })
        canceledBookingsCount = canceled.count

        await tx.booking.deleteMany({
          where: { scheduleId: { in: scheduleIds } },
        })
      }

      const deletedSchedules = await tx.tourSchedule.deleteMany({
        where: { date: { gte: from, lte: to } },
      })

      const deletedDateBlocks = removeBlocks
        ? await tx.dateBlock.deleteMany({ where: { date: { gte: from, lte: to } } })
        : { count: 0 }

      return {
        daysCount,
        deletedSchedulesCount: deletedSchedules.count,
        canceledBookingsCount,
        deletedDateBlocksCount: deletedDateBlocks.count,
      }
    })

    return result
  }

  @Delete(':id')
  async deleteSchedule(@Param('id') id: string) {
    const schedule = await this.prisma.tourSchedule.findUnique({
      where: { id },
      include: { bookings: true },
    })
    if (!schedule) throw new NotFoundException('Schedule not found')

    const result = await this.prisma.$transaction(async (tx) => {
      const activeStatuses = ['PENDING', 'CONFIRMED'] as const
      const activeCount = await tx.booking.count({
        where: { scheduleId: id, status: { in: [...activeStatuses] } },
      })

      if (activeCount > 0) {
        await tx.booking.updateMany({
          where: { scheduleId: id, status: { in: [...activeStatuses] } },
          data: { status: 'CANCELED' },
        })
      }

      await tx.booking.deleteMany({ where: { scheduleId: id } })

      await tx.tourSchedule.delete({ where: { id } })
      return activeCount
    })

    return { deletedScheduleId: id, canceledBookingsCount: result }
  }

  @Post('bulk/range')
  async bulkCreateRange(@Body() body: BulkRangeCreateDto) {
    const start = parseDateOnlyOrThrow(body.dateFrom)
    const end = parseDateOnlyOrThrow(body.dateTo)
    if (end.getTime() < start.getTime()) {
      throw new BadRequestException('dateTo must be greater or equal to dateFrom')
    }

    const skipExisting = body.skipExisting ?? true
    const weekdays = new Set(body.weekdays)
    const times = [...new Set(body.times)]
    if (times.some((time) => !isTimeFormatValid(time))) throw new BadRequestException('Invalid time value')

    const blockedKeys = await this.getBlockedDateKeysInRange(start, end, body.tourTypeId)
    const itemsCreated: Array<{ id: string; date: Date; startTime: string; tourTypeId: number }> = []
    let skippedExisting = 0
    let skippedBlocked = 0

    for (const day of enumerateDays(start, end)) {
      if (!weekdays.has(weekdayMonBased(day))) continue
      const key = dateKeyLocal(day)
      if (blockedKeys.has(key)) {
        skippedBlocked += times.length
        continue
      }

      for (const time of times) {
        try {
          const created = await this.prisma.tourSchedule.create({
            data: {
              date: day,
              startTime: time,
              tourTypeId: body.tourTypeId,
              capacity: body.capacity,
              priceBase: body.priceBase,
              isWeekend: [0, 6].includes(day.getDay()),
            },
            select: { id: true, date: true, startTime: true, tourTypeId: true },
          })
          itemsCreated.push(created)
        } catch (error) {
          if ((error as { code?: string })?.code === 'P2002' && skipExisting) {
            skippedExisting += 1
            continue
          }
          if ((error as { code?: string })?.code === 'P2002') {
            throw new ConflictException('Some schedules already exist')
          }
          throw error
        }
      }
    }

    return {
      createdCount: itemsCreated.length,
      skippedExisting,
      skippedBlocked,
      itemsCreated,
    }
  }

  @Post('bulk/copy-week')
  async bulkCopyWeek(@Body() body: BulkCopyWeekDto) {
    const sourceWeekStart = parseDateOnlyOrThrow(body.sourceWeekStart)
    if (weekdayMonBased(sourceWeekStart) !== 1) {
      throw new BadRequestException('sourceWeekStart must be Monday')
    }
    const skipExisting = body.skipExisting ?? true

    const range = weekRangeFromMonday(sourceWeekStart)
    const where: Prisma.TourScheduleWhereInput = {
      date: { gte: range.start, lte: range.end },
    }
    if (body.includeTourTypeIds?.length) {
      where.tourTypeId = { in: body.includeTourTypeIds }
    }

    const sourceSlots = await this.prisma.tourSchedule.findMany({
      where,
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      select: {
        date: true,
        startTime: true,
        tourTypeId: true,
        capacity: true,
        priceBase: true,
      },
    })

    const itemsCreated: Array<{ id: string; date: Date; startTime: string; tourTypeId: number }> = []
    let skippedExisting = 0
    let skippedBlocked = 0

    for (let week = 1; week <= body.weeksForward; week += 1) {
      const blockCache = new Map<number, Set<string>>()

      for (const source of sourceSlots) {
        const targetDate = addDays(source.date, week * 7)
        const dateKey = dateKeyLocal(targetDate)

        if (!blockCache.has(source.tourTypeId)) {
          const localRange = dayRangeLocal(dateKey)
          blockCache.set(
            source.tourTypeId,
            await this.getBlockedDateKeysInRange(localRange.start, localRange.end, source.tourTypeId),
          )
        }

        if (blockCache.get(source.tourTypeId)?.has(dateKey)) {
          skippedBlocked += 1
          continue
        }

        try {
          const created = await this.prisma.tourSchedule.create({
            data: {
              date: targetDate,
              startTime: source.startTime,
              tourTypeId: source.tourTypeId,
              capacity: source.capacity,
              priceBase: source.priceBase,
              isWeekend: [0, 6].includes(targetDate.getDay()),
            },
            select: { id: true, date: true, startTime: true, tourTypeId: true },
          })
          itemsCreated.push(created)
        } catch (error) {
          if ((error as { code?: string })?.code === 'P2002' && skipExisting) {
            skippedExisting += 1
            continue
          }
          if ((error as { code?: string })?.code === 'P2002') {
            throw new ConflictException('Some schedules already exist')
          }
          throw error
        }
      }
    }

    return {
      createdCount: itemsCreated.length,
      skippedExisting,
      skippedBlocked,
      itemsCreated,
    }
  }

  private async assertDateNotBlocked(date: Date, tourTypeId: number) {
    const key = dateKeyLocal(date)
    const range = dayRangeLocal(key)
    const block = await this.prisma.dateBlock.findFirst({
      where: {
        isActive: true,
        date: { gte: range.start, lte: range.end },
        OR: [{ tourTypeId: null }, { tourTypeId }],
      },
      select: { id: true },
    })

    if (block) throw new ConflictException('Date is blocked')
  }

  private async getBlockedDateKeysInRange(start: Date, end: Date, tourTypeId: number): Promise<Set<string>> {
    const blocks = await this.prisma.dateBlock.findMany({
      where: {
        isActive: true,
        date: { gte: start, lte: end },
        OR: [{ tourTypeId: null }, { tourTypeId }],
      },
      select: { date: true },
    })
    return new Set(blocks.map((row) => dateKeyLocal(row.date)))
  }
}

@Controller('api/admin/slots')
@UseGuards(AdminGuard)
export class AdminSlotCandidatesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('candidates')
  async candidates(@Query() query: SlotCandidatesQueryDto) {
    const where: Prisma.TourScheduleWhereInput = {}

    if (query.date) {
      const range = dayRangeLocal(query.date)
      where.date = { gte: range.start, lte: range.end }
    }
    if (query.tourTypeId) where.tourTypeId = query.tourTypeId
    if (query.excludeScheduleId) where.id = { not: query.excludeScheduleId }

    const items = await this.prisma.tourSchedule.findMany({
      where,
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      include: { tourType: true },
      take: 1000,
    })

    return {
      items: items.map((slot) => ({
        id: slot.id,
        date: slot.date,
        startTime: slot.startTime,
        tourTypeId: slot.tourTypeId,
        tourTypeName: slot.tourType.name,
        capacity: slot.capacity,
        bookedCount: slot.bookedCount,
        freeSpots: Math.max(0, slot.capacity - slot.bookedCount),
      })),
    }
  }
}
