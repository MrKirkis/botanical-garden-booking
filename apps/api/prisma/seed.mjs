import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const TOUR_TYPES = [
  { id: 1, name: 'Индивидуальная', description: 'Персональная экскурсия с гидом', maxPeople: 5, basePrice: 2000 },
  { id: 2, name: 'Групповая', description: 'Экскурсия для организованных групп', maxPeople: 15, basePrice: 1200 },
  { id: 3, name: 'Сборная группа', description: 'Присоединение к существующей группе', maxPeople: 10, basePrice: 900 },
]

const TIMES = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00']

function isWeekend(date) {
  const day = date.getDay()
  return day === 0 || day === 6
}

async function main() {
  for (const type of TOUR_TYPES) {
    await prisma.tourType.upsert({
      where: { id: type.id },
      update: { name: type.name, description: type.description, maxPeople: type.maxPeople, isActive: true },
      create: { id: type.id, name: type.name, description: type.description, maxPeople: type.maxPeople, isActive: true },
    })
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  for (let i = 0; i < 45; i += 1) {
    const date = new Date(today)
    date.setDate(today.getDate() + i)
    if (isWeekend(date)) continue

    for (const type of TOUR_TYPES) {
      for (const time of TIMES) {
        await prisma.tourSchedule.upsert({
          where: { date_startTime_tourTypeId: { date, startTime: time, tourTypeId: type.id } },
          update: { capacity: type.maxPeople, priceBase: type.basePrice, isWeekend: false },
          create: { date, startTime: time, capacity: type.maxPeople, priceBase: type.basePrice, isWeekend: false, tourTypeId: type.id },
        })
      }
    }
  }

  const adminPasswordHash = await bcrypt.hash('admin12345', 10)

  await prisma.user.upsert({
    where: { email: 'admin@desktopsad.local' },
    update: { passwordHash: adminPasswordHash, role: 'ADMIN' },
    create: { email: 'admin@desktopsad.local', passwordHash: adminPasswordHash, role: 'ADMIN' },
  })
}

main().then(async () => {
  await prisma.$disconnect()
}).catch(async (error) => {
  console.error(error)
  await prisma.$disconnect()
  process.exit(1)
})

