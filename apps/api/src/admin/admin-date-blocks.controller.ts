import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query, UseGuards } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { AdminGuard } from '../auth/admin.guard'
import { BulkRangeDateBlockDto, CreateDateBlockDto, DateBlocksQueryDto, UpdateDateBlockDto } from './dto/date-blocks.dto'
import { dateKeyLocal, dayRangeLocal, enumerateDays, parseDateOnlyOrThrow } from '../common/date-utils'

@Controller('api/admin/date-blocks')
@UseGuards(AdminGuard)
export class AdminDateBlocksController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Query() query: DateBlocksQueryDto) {
    const where: Prisma.DateBlockWhereInput = {}

    if (query.dateFrom || query.dateTo) {
      if (!query.dateFrom || !query.dateTo) {
        throw new BadRequestException('dateFrom and dateTo should be provided together')
      }
      const from = parseDateOnlyOrThrow(query.dateFrom)
      const to = parseDateOnlyOrThrow(query.dateTo)
      to.setHours(23, 59, 59, 999)
      where.date = { gte: from, lte: to }
    }
    if (typeof query.isActive === 'boolean') where.isActive = query.isActive
    if (query.tourTypeId) where.tourTypeId = query.tourTypeId

    const items = await this.prisma.dateBlock.findMany({
      where,
      orderBy: [{ date: 'asc' }, { tourTypeId: 'asc' }],
      include: { tourType: true },
      take: 1000,
    })

    return { items }
  }

  @Post()
  async create(@Body() body: CreateDateBlockDto) {
    const date = parseDateOnlyOrThrow(body.date)
    const range = dayRangeLocal(body.date)
    const tourTypeId = body.tourTypeId ?? null

    const existing = await this.prisma.dateBlock.findFirst({
      where: {
        date: { gte: range.start, lte: range.end },
        tourTypeId,
      },
      include: { tourType: true },
    })

    if (existing) {
      const item = await this.prisma.dateBlock.update({
        where: { id: existing.id },
        data: {
          isActive: true,
          reason: body.reason?.trim() || null,
        },
        include: { tourType: true },
      })

      return { item }
    }

    const item = await this.prisma.dateBlock.create({
      data: {
        date,
        tourTypeId,
        reason: body.reason?.trim() || null,
      },
      include: { tourType: true },
    })

    return { item }
  }

  @Post('bulk-range')
  async bulkRange(@Body() body: BulkRangeDateBlockDto) {
    const from = parseDateOnlyOrThrow(body.from)
    const to = parseDateOnlyOrThrow(body.to)
    to.setHours(23, 59, 59, 999)

    if (to.getTime() < from.getTime()) {
      throw new BadRequestException('to must be greater or equal to from')
    }

    const days = enumerateDays(from, to)
    if (days.length > 31) {
      throw new BadRequestException('Maximum range is 31 days')
    }

    const scopeTourTypeId = body.tourTypeId ?? null

    if (body.operation === 'create') {
      let affectedCount = 0

      for (const day of days) {
        const dayRange = dayRangeLocal(dateKeyLocal(day))
        const existing = await this.prisma.dateBlock.findFirst({
          where: {
            date: { gte: dayRange.start, lte: dayRange.end },
            tourTypeId: scopeTourTypeId,
          },
          select: { id: true },
        })

        if (existing) {
          await this.prisma.dateBlock.update({
            where: { id: existing.id },
            data: {
              isActive: true,
              reason: body.reason?.trim() || null,
            },
          })
          affectedCount += 1
          continue
        }

        await this.prisma.dateBlock.create({
          data: {
            date: day,
            tourTypeId: scopeTourTypeId,
            reason: body.reason?.trim() || null,
            isActive: true,
          },
        })
        affectedCount += 1
      }

      return { daysCount: days.length, affectedCount }
    }

    const where: Prisma.DateBlockWhereInput = {
      date: { gte: from, lte: to },
      tourTypeId: scopeTourTypeId,
    }

    if (body.operation === 'deactivate') {
      const result = await this.prisma.dateBlock.updateMany({
        where,
        data: { isActive: false },
      })
      return { daysCount: days.length, affectedCount: result.count }
    }

    const deleted = await this.prisma.dateBlock.deleteMany({ where })
    return { daysCount: days.length, affectedCount: deleted.count }
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: UpdateDateBlockDto) {
    const existing = await this.prisma.dateBlock.findUnique({ where: { id } })
    if (!existing) throw new NotFoundException('Date block not found')

    const item = await this.prisma.dateBlock.update({
      where: { id },
      data: {
        reason: body.reason?.trim() ?? existing.reason,
        isActive: typeof body.isActive === 'boolean' ? body.isActive : existing.isActive,
      },
      include: { tourType: true },
    })

    return { item }
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    const existing = await this.prisma.dateBlock.findUnique({ where: { id } })
    if (!existing) throw new NotFoundException('Date block not found')
    await this.prisma.dateBlock.delete({ where: { id } })
    return { deletedId: id }
  }
}
