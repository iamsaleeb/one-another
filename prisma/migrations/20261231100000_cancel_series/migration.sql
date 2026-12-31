-- DropForeignKey
ALTER TABLE "events" DROP CONSTRAINT "events_series_id_fkey";

-- AlterTable
ALTER TABLE "series" ADD COLUMN     "cancellation_reason" TEXT,
ADD COLUMN     "cancelled_at" TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
