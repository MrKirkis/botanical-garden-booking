import { Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Query, UseGuards } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { AdminGuard } from '../auth/admin.guard'
import { BookingQueryDto, BulkBookingStatusDto, UpdateBookingDto } from './dto/bookings.dto'
import { dayRangeLocal } from '../common/date-utils'

function calculatePrice(input: {
  basePrice: number
  participants: number
  isWeekend: boolean
  concessionType: 'NONE' | 'STUDENT' | 'SENIOR'
  visitType: 'STANDARD' | 'PRIVATE'
}) {
  let result = input.basePrice * input.participants
  if (input.isWeekend) result *= 1.15
  if (input.visitType === 'PRIVATE') result *= 1.2
  if (input.concessionType === 'STUDENT') result *= 0.85
  if (input.concessionType === 'SENIOR') result *= 0.8
  return Math.round(result * 100) / 100
}

@Controller('api/admin/bookings')
@UseGuards(AdminGuard)
export class AdminBookingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async bookings(@Query() query: BookingQueryDto) {
    const andConditions: Record<string, unknown>[] = []
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    if (query.status) andConditions.push({ status: query.status })

    if (query.date) {
      const range = dayRangeLocal(query.date)
      andConditions.push({
        schedule: {
          date: {
            gte: range.start,
            lte: range.end,
          },
        },
      })
    }

    if (query.scheduleId) andConditions.push({ scheduleId: query.scheduleId })

    if (query.scope === 'ARCHIVE') {
      andConditions.push({
        OR: [
          { isArchived: true },
          { status: 'CANCELED' },
          { schedule: { date: { lt: todayStart } } },
        ],
      })
    } else {
      andConditions.push(
        { isArchived: false },
        { status: { not: 'CANCELED' } },
        {
          OR: [
            { schedule: null },
            { schedule: { date: { gte: todayStart } } },
          ],
        },
      )
    }

    const where = andConditions.length ? { AND: andConditions } : {}

    const items = await this.prisma.booking.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      include: { schedule: { include: { tourType: true } } },
      take: 500,
    })

    return { items }
  }

  @Patch('bulk-status')
  async bulkStatus(@Body() body: BulkBookingStatusDto) {
    const result = await this.prisma.booking.updateMany({
      where: { id: { in: body.ids } },
      data: { status: body.status },
    })
    return { updatedCount: result.count }
  }

  @Patch(':id')
  async updateBooking(@Param('id') id: string, @Body() body: UpdateBookingDto) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: { schedule: { include: { tourType: true } } },
    })
    if (!booking) throw new NotFoundException('Booking not found')

    const nextParticipants = body.participants ?? booking.participants
    const nextConcessionType = body.concessionType ?? booking.concessionType
    const nextVisitType = body.visitType ?? booking.visitType
    const targetScheduleId = body.scheduleId ?? booking.scheduleId ?? null
    const allowTourTypeChange = Boolean(body.allowTourTypeChange)
    const archivePatch = body.isArchived === undefined
      ? {}
      : {
          isArchived: body.isArchived,
          archivedAt: body.isArchived ? new Date() : null,
        }

    const item = await this.prisma.$transaction(async (tx) => {
      if (!targetScheduleId) {
        return tx.booking.update({
          where: { id },
          data: {
            fullName: body.fullName?.trim() ?? booking.fullName,
            phone: body.phone?.trim() ?? booking.phone,
            status: body.status ?? booking.status,
            ...archivePatch,
          },
          include: { schedule: { include: { tourType: true } } },
        })
      }

      if (!booking.scheduleId) {
        const targetSchedule = await tx.tourSchedule.findUnique({
          where: { id: targetScheduleId },
          include: { tourType: true },
        })
        if (!targetSchedule) throw new NotFoundException('Target slot not found')
        const freeSpotsTarget = targetSchedule.capacity - targetSchedule.bookedCount
        if (freeSpotsTarget < nextParticipants) {
          throw new ConflictException('No available slots')
        }

        await tx.tourSchedule.update({
          where: { id: targetSchedule.id },
          data: { bookedCount: { increment: nextParticipants } },
        })

        const totalPrice = calculatePrice({
          basePrice: Number(targetSchedule.priceBase),
          participants: nextParticipants,
          isWeekend: targetSchedule.isWeekend,
          concessionType: nextConcessionType,
          visitType: nextVisitType,
        })

        return tx.booking.update({
          where: { id },
          data: {
            fullName: body.fullName?.trim() ?? booking.fullName,
            phone: body.phone?.trim() ?? booking.phone,
            participants: nextParticipants,
            concessionType: nextConcessionType,
            visitType: nextVisitType,
            status: body.status ?? booking.status,
            scheduleId: targetSchedule.id,
            totalPrice,
            ...archivePatch,
          },
          include: { schedule: { include: { tourType: true } } },
        })
      }

      const sourceSchedule = await tx.tourSchedule.findUnique({
        where: { id: booking.scheduleId },
        include: { tourType: true },
      })
      if (!sourceSchedule) throw new NotFoundException('Source slot not found')

      const targetSchedule = await tx.tourSchedule.findUnique({
        where: { id: targetScheduleId },
        include: { tourType: true },
      })
      if (!targetSchedule) throw new NotFoundException('Target slot not found')

      const sameSchedule = sourceSchedule.id === targetSchedule.id
      if (!sameSchedule && sourceSchedule.tourTypeId !== targetSchedule.tourTypeId && !allowTourTypeChange) {
        throw new ConflictException('Tour type change is forbidden')
      }

      if (sameSchedule) {
        const delta = nextParticipants - booking.participants
        if (delta > 0 && targetSchedule.capacity - targetSchedule.bookedCount < delta) {
          throw new ConflictException('No available slots')
        }
        if (delta !== 0) {
          await tx.tourSchedule.update({
            where: { id: targetSchedule.id },
            data: { bookedCount: { increment: delta } },
          })
        }
      } else {
        const freeSpotsTarget = targetSchedule.capacity - targetSchedule.bookedCount
        if (freeSpotsTarget < nextParticipants) {
          throw new ConflictException('No available slots')
        }

        await tx.tourSchedule.update({
          where: { id: sourceSchedule.id },
          data: { bookedCount: { decrement: booking.participants } },
        })
        await tx.tourSchedule.update({
          where: { id: targetSchedule.id },
          data: { bookedCount: { increment: nextParticipants } },
        })
      }

      const totalPrice = calculatePrice({
        basePrice: Number(targetSchedule.priceBase),
        participants: nextParticipants,
        isWeekend: targetSchedule.isWeekend,
        concessionType: nextConcessionType,
        visitType: nextVisitType,
      })

      return tx.booking.update({
        where: { id },
        data: {
          fullName: body.fullName?.trim() ?? booking.fullName,
          phone: body.phone?.trim() ?? booking.phone,
          participants: nextParticipants,
          concessionType: nextConcessionType,
          visitType: nextVisitType,
          status: body.status ?? booking.status,
          scheduleId: targetSchedule.id,
          totalPrice,
          ...archivePatch,
        },
        include: { schedule: { include: { tourType: true } } },
      })
    })

    return { item }
  }
}
