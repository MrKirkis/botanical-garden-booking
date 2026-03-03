-- CreateTable
CREATE TABLE "DateBlock" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "reason" VARCHAR(300),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "tourTypeId" INTEGER,

    CONSTRAINT "DateBlock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DateBlock_date_idx" ON "DateBlock"("date");

-- CreateIndex
CREATE INDEX "DateBlock_tourTypeId_idx" ON "DateBlock"("tourTypeId");

-- CreateIndex
CREATE UNIQUE INDEX "DateBlock_date_tourTypeId_key" ON "DateBlock"("date", "tourTypeId");

-- AddForeignKey
ALTER TABLE "DateBlock" ADD CONSTRAINT "DateBlock_tourTypeId_fkey" FOREIGN KEY ("tourTypeId") REFERENCES "TourType"("id") ON DELETE CASCADE ON UPDATE CASCADE;
