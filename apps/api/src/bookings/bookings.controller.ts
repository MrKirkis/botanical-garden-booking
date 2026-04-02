import { BadRequestException, Body, ConflictException, Controller, Delete, NotFoundException, Param, Post } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { Transform, Type } from 'class-transformer'
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator'
import { dateKeyLocal, dayRangeLocal } from '../common/date-utils'
import { FULL_NAME_PATTERN, PHONE_PATTERN, normalizePhone, sanitizeFullName } from '../common/input-validation'

class CreateBookingDto {
  @IsString()
  @MinLength(1)
  scheduleId!: string

  @Transform(({ value }) => sanitizeFullName(value))
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  @Matches(FULL_NAME_PATTERN)
  fullName!: string

  @IsOptional()
  @IsEmail()
  email?: string

  @Transform(({ value }) => normalizePhone(value))
  @IsString()
  @MinLength(12)
  @MaxLength(12)
  @Matches(PHONE_PATTERN)
  phone!: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  participants?: number

  @IsOptional()
  @IsIn(['NONE', 'STUDENT', 'SENIOR'])
  concessionType?: 'NONE' | 'STUDENT' | 'SENIOR'

  @IsOptional()
  @IsIn(['STANDARD', 'PRIVATE'])
  visitType?: 'STANDARD' | 'PRIVATE'
}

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

@Controller('api/bookings')
export class BookingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  async createBooking(@Body() body: CreateBookingDto) {
    const scheduleId = String(body?.scheduleId ?? '').trim()
    const fullName = sanitizeFullName(body?.fullName)
    const email = body?.email ? String(body.email).trim() : null
    const phone = normalizePhone(body?.phone)
    const participants = Number(body?.participants ?? 1)
    const concessionType = (body?.concessionType ?? 'NONE') as 'NONE' | 'STUDENT' | 'SENIOR'
    const visitType = (body?.visitType ?? 'STANDARD') as 'STANDARD' | 'PRIVATE'

    if (
      !scheduleId
      || !fullName
      || !FULL_NAME_PATTERN.test(fullName)
      || !phone
      || !PHONE_PATTERN.test(phone)
      || !Number.isInteger(participants)
      || participants < 1
      || participants > 500
    ) {
      throw new BadRequestException('Invalid payload')
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const schedule = await tx.tourSchedule.findUnique({ where: { id: scheduleId } })
      if (!schedule) throw new NotFoundException('Slot not found')

      const dayKey = dateKeyLocal(schedule.date)
      const range = dayRangeLocal(dayKey)
      const block = await tx.dateBlock.findFirst({
        where: {
          isActive: true,
          date: { gte: range.start, lte: range.end },
          OR: [{ tourTypeId: null }, { tourTypeId: schedule.tourTypeId }],
        },
        select: { id: true },
      })
      if (block) throw new ConflictException('Date is blocked')

      const freeSpots = schedule.capacity - schedule.bookedCount
      if (freeSpots < participants) throw new ConflictException('No available slots')

      const totalPrice = calculatePrice({
        basePrice: Number(schedule.priceBase),
        participants,
        isWeekend: schedule.isWeekend,
        concessionType,
        visitType,
      })

      const created = await tx.booking.create({
        data: {
          scheduleId,
          fullName,
          email,
          phone,
          participants,
          concessionType,
          visitType,
          totalPrice,
          status: 'PENDING',
        },
      })

      await tx.tourSchedule.update({
        where: { id: scheduleId },
        data: { bookedCount: { increment: participants } },
      })

      const scheduleWithType = await tx.tourSchedule.findUnique({
        where: { id: scheduleId },
        include: { tourType: true },
      })

      if (!scheduleWithType) throw new NotFoundException('Slot not found')

      return {
        booking: created,
        schedule: scheduleWithType,
      }
    })

    return {
      item: result.booking,
      bookingId: result.booking.id,
      schedule: {
        date: result.schedule.date,
        startTime: result.schedule.startTime,
      },
      tourType: {
        id: result.schedule.tourType.id,
        name: result.schedule.tourType.name,
      },
    }
  }

  @Delete(':id')
  async cancelBooking(@Param('id') id: string) {
    const bookingId = String(id ?? '').trim()
    if (!bookingId) throw new BadRequestException('Invalid booking id')

    const item = await this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { schedule: true },
      })

      if (!booking) throw new NotFoundException('Booking not found')

      if (booking.status === 'CANCELED') return booking

      if (booking.scheduleId) {
        await tx.tourSchedule.update({
          where: { id: booking.scheduleId },
          data: { bookedCount: { decrement: booking.participants } },
        })
      }

      return tx.booking.update({
        where: { id: bookingId },
        data: { status: 'CANCELED' },
        include: { schedule: true },
      })
    })

    return { item }
  }
}
