ALTER TABLE "Booking"
ADD COLUMN "isArchived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE INDEX "Booking_isArchived_idx" ON "Booking"("isArchived");
