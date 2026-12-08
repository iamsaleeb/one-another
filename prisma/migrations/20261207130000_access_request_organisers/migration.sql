-- Access requests on an Organiser (see ADR 0003). The CHECK constraint that
-- covers the new column is in the next migration: Postgres won't use an enum
-- value in the transaction that added it.

-- AlterEnum
ALTER TYPE "resource_type" ADD VALUE 'ORGANISER';

-- AlterTable
ALTER TABLE "access_requests" ADD COLUMN     "organiser_id" TEXT;

-- CreateIndex
CREATE INDEX "access_requests_organiser_id_status_idx" ON "access_requests"("organiser_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "access_requests_requester_id_organiser_id_key" ON "access_requests"("requester_id", "organiser_id");

-- AddForeignKey
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_organiser_id_fkey" FOREIGN KEY ("organiser_id") REFERENCES "organisers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

