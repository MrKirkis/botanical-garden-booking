import { Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, UseGuards } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { AdminGuard } from '../auth/admin.guard'
import { CreateTourTypeDto, UpdateTourTypeDto } from './dto/tour-types.dto'

@Controller('api/admin/tour-types')
@UseGuards(AdminGuard)
export class AdminTourTypesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const items = await this.prisma.tourType.findMany({
      orderBy: { id: 'asc' },
      include: {
        _count: {
          select: {
            schedules: true,
          },
        },
      },
    })

    const activeCounts = await this.prisma.booking.groupBy({
      by: ['scheduleId'],
      where: { status: { in: ['PENDING', 'CONFIRMED'] } },
      _sum: { participants: true },
    })
    const activeBySchedule = new Map(activeCounts.map((row) => [row.scheduleId, Number(row._sum.participants || 0)]))

    const schedules = await this.prisma.tourSchedule.findMany({
      select: { id: true, tourTypeId: true },
    })
    const activeByType = new Map<number, number>()
    for (const row of schedules) {
      const add = activeBySchedule.get(row.id) || 0
      activeByType.set(row.tourTypeId, (activeByType.get(row.tourTypeId) || 0) + add)
    }

    return {
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        maxPeople: item.maxPeople,
        isActive: item.isActive,
        slotsCount: item._count.schedules,
        activeBookingsCount: activeByType.get(item.id) || 0,
      })),
    }
  }

  @Post()
  async create(@Body() body: CreateTourTypeDto) {
    const exists = await this.prisma.tourType.findFirst({
      where: { name: body.name.trim() },
      select: { id: true },
    })
    if (exists) throw new ConflictException('Tour type with this name already exists')

    const item = await this.prisma.tourType.create({
      data: {
        name: body.name.trim(),
        description: body.description.trim(),
        maxPeople: Math.round(body.maxPeople),
        isActive: typeof body.isActive === 'boolean' ? body.isActive : true,
      },
    })
    return { item }
  }

  @Patch(':id')
  async update(@Param('id') idRaw: string, @Body() body: UpdateTourTypeDto) {
    const id = Number(idRaw)
    if (!Number.isInteger(id) || id < 1) throw new NotFoundException('Tour type not found')

    const existing = await this.prisma.tourType.findUnique({ where: { id } })
    if (!existing) throw new NotFoundException('Tour type not found')

    if (body.name) {
      const duplicate = await this.prisma.tourType.findFirst({
        where: { id: { not: id }, name: body.name.trim() },
        select: { id: true },
      })
      if (duplicate) throw new ConflictException('Tour type with this name already exists')
    }

    const item = await this.prisma.tourType.update({
      where: { id },
      data: {
        name: body.name?.trim() ?? existing.name,
        description: body.description?.trim() ?? existing.description,
        maxPeople: typeof body.maxPeople === 'number' ? Math.round(body.maxPeople) : existing.maxPeople,
        isActive: typeof body.isActive === 'boolean' ? body.isActive : existing.isActive,
      },
    })

    return { item }
  }

  @Delete(':id')
  async remove(@Param('id') idRaw: string) {
    const id = Number(idRaw)
    if (!Number.isInteger(id) || id < 1) throw new NotFoundException('Tour type not found')

    const existing = await this.prisma.tourType.findUnique({ where: { id } })
    if (!existing) throw new NotFoundException('Tour type not found')

    const result = await this.prisma.$transaction(async (tx) => {
      const schedules = await tx.tourSchedule.findMany({
        where: { tourTypeId: id },
        select: { id: true },
      })
      const scheduleIds = schedules.map((row) => row.id)

      let canceledBookingsCount = 0
      if (scheduleIds.length > 0) {
        const active = await tx.booking.updateMany({
          where: { scheduleId: { in: scheduleIds }, status: { in: ['PENDING', 'CONFIRMED'] } },
          data: { status: 'CANCELED' },
        })
        canceledBookingsCount = active.count

        await tx.booking.deleteMany({
          where: { scheduleId: { in: scheduleIds } },
        })
      }

      const deletedDateBlocks = await tx.dateBlock.deleteMany({ where: { tourTypeId: id } })
      const deletedSchedules = await tx.tourSchedule.deleteMany({ where: { tourTypeId: id } })
      await tx.tourType.delete({ where: { id } })

      return {
        deletedTourTypeId: id,
        deletedSchedulesCount: deletedSchedules.count,
        canceledBookingsCount,
        deletedDateBlocksCount: deletedDateBlocks.count,
      }
    })

    return result
  }
}
