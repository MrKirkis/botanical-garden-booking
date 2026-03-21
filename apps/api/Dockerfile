FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/web/package.json apps/web/package.json

RUN npm ci --include=dev

COPY . .

RUN npm run db:generate --workspace @desktopsad/api
RUN npm run build --workspace @desktopsad/api

WORKDIR /app/apps/api

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && node prisma/seed.mjs && node dist/main.js"]
