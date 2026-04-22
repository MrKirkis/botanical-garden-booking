# DesktopSad Monorepo

Монорепозиторий проекта с разделением на клиент, админку и API.

## Пакеты

- `apps/web` — клиентское приложение (React + Vite), порт `5173`
- `apps/admin` — админ-панель (React + Vite), порт `5174`
- `apps/api` — серверная часть (Nest.js + Prisma + PostgreSQL), порт `3000`

## Быстрый старт

1. Установите зависимости: `npm install`
2. Создайте `apps/api/.env` из `apps/api/.env.example`
3. Поднимите PostgreSQL: `docker compose up -d postgres`
4. Инициализируйте БД:
   - `npm run db:generate --workspace @desktopsad/api`
   - `npm run db:migrate --workspace @desktopsad/api -- --name init`
   - `npm run db:seed --workspace @desktopsad/api`
5. Запуск всех приложений: `npm run dev`

## URL

- Клиент: `http://localhost:5173`
- Админка: `http://localhost:5174`
- API health: `http://localhost:3000/api/health`

## Инициальный superadmin

- Создается сидом только на пустой БД.
- Задается через `SUPERADMIN_EMAIL` и `SUPERADMIN_PASSWORD` в `apps/api/.env`.
- При повторных запусках существующий админ не пересоздается, и пароль не перезаписывается.

## Ключевые API

- `POST /api/auth/login`
- `GET /api/tours`
- `GET /api/slots/available-dates?tourTypeId=...&month=YYYY-MM`
- `GET /api/slots?date=YYYY-MM-DD&tourTypeId=1`
- `POST /api/bookings` (phone required, email optional)
- `GET /api/admin/me`
- `GET /api/admin/bookings?status=&date=YYYY-MM-DD`
- `PATCH /api/admin/bookings/:id`
- `GET /api/admin/schedules?date=YYYY-MM-DD`
- `PATCH /api/admin/schedules/:id`
