import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const TOUR_TYPES = [
  {
    id: 101,
    name: 'В составе сборной группы',
    description: 'Экскурсия в составе сборной группы по расписанию',
    maxPeople: 15,
    basePrice: 1200,
  },
  {
    id: 102,
    name: 'Вечерние экскурсии',
    description: 'Специальные вечерние экскурсии по предварительной записи',
    maxPeople: 20,
    basePrice: 1500,
  },
]

const TIMES_BY_TYPE = {
  101: ['10:00', '12:00', '14:00', '16:00'],
  102: ['18:00', '19:00', '20:00'],
}

function isWeekend(date) {
  const day = date.getDay()
  return day === 0 || day === 6
}

async function cleanupLegacyData() {
  const allowedIds = TOUR_TYPES.map((v) => v.id)

  await prisma.booking.deleteMany({
    where: {
      schedule: {
        tourTypeId: { notIn: allowedIds },
      },
    },
  })

  await prisma.tourSchedule.deleteMany({
    where: {
      tourTypeId: { notIn: allowedIds },
    },
  })

  await prisma.tourType.deleteMany({
    where: {
      id: { notIn: allowedIds },
    },
  })
}

async function upsertTourTypes() {
  for (const type of TOUR_TYPES) {
    await prisma.tourType.upsert({
      where: { id: type.id },
      update: {
        name: type.name,
        description: type.description,
        maxPeople: type.maxPeople,
        isActive: true,
      },
      create: {
        id: type.id,
        name: type.name,
        description: type.description,
        maxPeople: type.maxPeople,
        isActive: true,
      },
    })
  }
}

async function upsertSchedules() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  for (let i = 0; i < 60; i += 1) {
    const date = new Date(today)
    date.setDate(today.getDate() + i)

    if (isWeekend(date)) continue

    for (const type of TOUR_TYPES) {
      const times = TIMES_BY_TYPE[type.id] || []

      for (const time of times) {
        await prisma.tourSchedule.upsert({
          where: {
            date_startTime_tourTypeId: {
              date,
              startTime: time,
              tourTypeId: type.id,
            },
          },
          update: {
            capacity: type.maxPeople,
            priceBase: type.basePrice,
            isWeekend: false,
          },
          create: {
            date,
            startTime: time,
            capacity: type.maxPeople,
            priceBase: type.basePrice,
            isWeekend: false,
            tourTypeId: type.id,
          },
        })
      }
    }
  }
}

async function upsertAdmin() {
  const adminPasswordHash = await bcrypt.hash('admin12345', 10)

  await prisma.user.upsert({
    where: { email: 'admin@desktopsad.local' },
    update: {
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
    create: {
      email: 'admin@desktopsad.local',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  })
}

async function main() {
  await cleanupLegacyData()
  await upsertTourTypes()
  await upsertSchedules()
  await upsertAdmin()
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (error) => {
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  })