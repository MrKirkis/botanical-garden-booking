import { BadRequestException, ConflictException, Controller, NotFoundException, Post, Body } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { Type } from 'class-transformer'
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator'

class CreateBookingDto {
  @IsString()
  @MinLength(1)
  scheduleId!: string

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  fullName!: string

  @IsEmail()
  email!: string

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | null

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
    const fullName = String(body?.fullName ?? '').trim()
    const email = String(body?.email ?? '').trim()
    const participants = Number(body?.participants ?? 1)
    const concessionType = (body?.concessionType ?? 'NONE') as 'NONE' | 'STUDENT' | 'SENIOR'
    const visitType = (body?.visitType ?? 'STANDARD') as 'STANDARD' | 'PRIVATE'

    if (!scheduleId || !fullName || !email || !Number.isInteger(participants) || participants < 1 || participants > 500) {
      throw new BadRequestException('Invalid payload')
    }

    const booking = await this.prisma.$transaction(async (tx) => {
      const schedule = await tx.tourSchedule.findUnique({ where: { id: scheduleId } })
      if (!schedule) throw new NotFoundException('Slot not found')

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
          phone: body?.phone ?? null,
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

      return created
    })

    return { item: booking }
  }
}
