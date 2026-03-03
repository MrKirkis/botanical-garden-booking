-- Make email optional and phone required for booking contact flow
ALTER TABLE "Booking" ALTER COLUMN "email" DROP NOT NULL;

UPDATE "Booking"
SET "phone" = '0000000'
WHERE "phone" IS NULL OR length(trim("phone")) = 0;

ALTER TABLE "Booking" ALTER COLUMN "phone" SET NOT NULL;

DROP INDEX IF EXISTS "Booking_email_idx";
CREATE INDEX "Booking_phone_idx" ON "Booking"("phone");
