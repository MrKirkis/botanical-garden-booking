import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const BASE_TOUR_TYPES = [
  {
    name: 'В составе сборной группы',
    description: 'Экскурсия в составе сборной группы по расписанию',
    maxPeople: 15,
    basePrice: 1200,
  },
  {
    name: 'Вечерние экскурсии',
    description: 'Специальные вечерние экскурсии по предварительной записи',
    maxPeople: 20,
    basePrice: 1500,
  },
]

const TIMES_BY_NAME = {
  'В составе сборной группы': ['10:00', '12:00', '14:00', '16:00'],
  'Вечерние экскурсии': ['18:00', '19:00', '20:00'],
}

function isWeekend(date) {
  const day = date.getDay()
  return day === 0 || day === 6
}

async function ensureBaseTourTypes() {
  const result = []
  for (const type of BASE_TOUR_TYPES) {
    const existing = await prisma.tourType.findFirst({
      where: { name: type.name },
    })

    const item = existing
      ? await prisma.tourType.update({
          where: { id: existing.id },
          data: {
            description: type.description,
            maxPeople: type.maxPeople,
            isActive: true,
          },
        })
      : await prisma.tourType.create({
          data: {
            name: type.name,
            description: type.description,
            maxPeople: type.maxPeople,
            isActive: true,
          },
        })
    result.push({ ...item, basePrice: type.basePrice })
  }
  return result
}

async function upsertBaseSchedules(baseTypes) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  for (let i = 0; i < 60; i += 1) {
    const date = new Date(today)
    date.setDate(today.getDate() + i)
    if (isWeekend(date)) continue

    for (const type of baseTypes) {
      const times = TIMES_BY_NAME[type.name] || []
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

async function ensureSuperAdmin() {
  const existingAdmin = await prisma.user.findFirst({
    where: { role: 'ADMIN' },
  })

  if (existingAdmin) return

  const adminEmail = process.env.SUPERADMIN_EMAIL
  const adminPassword = process.env.SUPERADMIN_PASSWORD

  if (!adminEmail || !adminPassword) {
    console.warn(
      'SUPERADMIN_EMAIL or SUPERADMIN_PASSWORD is not set. Skipping superadmin bootstrap for an empty database.',
    )
    return
  }

  const adminPasswordHash = await bcrypt.hash(adminPassword, 10)

  await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  })
}

async function main() {
  const baseTypes = await ensureBaseTourTypes()
  await upsertBaseSchedules(baseTypes)
  await ensureSuperAdmin()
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
