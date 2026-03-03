import { Controller, Get } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Controller('api/tours')
export class ToursController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getTours() {
    const allowedNames = ['В составе сборной группы', 'Вечерние экскурсии']

    const items = await this.prisma.tourType.findMany({
      where: { isActive: true, name: { in: allowedNames } },
      orderBy: { id: 'asc' },
      select: { id: true, name: true, description: true, maxPeople: true },
    })

    return { items }
  }
}
