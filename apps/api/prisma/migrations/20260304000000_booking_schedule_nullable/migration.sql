ALTER TABLE "Booking" DROP CONSTRAINT "Booking_scheduleId_fkey";
ALTER TABLE "Booking" ALTER COLUMN "scheduleId" DROP NOT NULL;
ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_scheduleId_fkey"
  FOREIGN KEY ("scheduleId") REFERENCES "TourSchedule"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;