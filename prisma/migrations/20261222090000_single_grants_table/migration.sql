-- CreateEnum
CREATE TYPE "grant_role" AS ENUM ('CHURCH_ADMIN', 'CHURCH_TEAM', 'ORGANISER_ADMIN', 'ORGANISER_TEAM', 'SERIES_MANAGER', 'SERIES_EDITOR', 'SERIES_HELPER', 'EVENT_MANAGER', 'EVENT_EDITOR', 'EVENT_HELPER');

-- DropForeignKey
ALTER TABLE "church_memberships" DROP CONSTRAINT "church_memberships_user_id_fkey";

-- DropForeignKey
ALTER TABLE "church_memberships" DROP CONSTRAINT "church_memberships_church_id_fkey";

-- DropForeignKey
ALTER TABLE "organiser_memberships" DROP CONSTRAINT "organiser_memberships_user_id_fkey";

-- DropForeignKey
ALTER TABLE "organiser_memberships" DROP CONSTRAINT "organiser_memberships_organiser_id_fkey";

-- DropForeignKey
ALTER TABLE "event_staff_assignments" DROP CONSTRAINT "event_staff_assignments_user_id_fkey";

-- DropForeignKey
ALTER TABLE "event_staff_assignments" DROP CONSTRAINT "event_staff_assignments_event_id_fkey";

-- DropForeignKey
ALTER TABLE "series_staff_assignments" DROP CONSTRAINT "series_staff_assignments_user_id_fkey";

-- DropForeignKey
ALTER TABLE "series_staff_assignments" DROP CONSTRAINT "series_staff_assignments_series_id_fkey";

-- AlterTable
ALTER TABLE "access_requests" DROP COLUMN "gave_grant",
DROP COLUMN "requested_role",
ADD COLUMN     "granted_role" "grant_role";

-- DropTable
DROP TABLE "church_memberships";

-- DropTable
DROP TABLE "organiser_memberships";

-- DropTable
DROP TABLE "event_staff_assignments";

-- DropTable
DROP TABLE "series_staff_assignments";

-- DropEnum
DROP TYPE "church_role";

-- DropEnum
DROP TYPE "organiser_role";

-- DropEnum
DROP TYPE "event_role";

-- DropEnum
DROP TYPE "series_role";

-- CreateTable
CREATE TABLE "grants" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "grant_role" NOT NULL,
    "church_id" TEXT,
    "organiser_id" TEXT,
    "series_id" TEXT,
    "event_id" TEXT,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by" TEXT,

    CONSTRAINT "grants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "grants_church_id_idx" ON "grants"("church_id");

-- CreateIndex
CREATE INDEX "grants_organiser_id_idx" ON "grants"("organiser_id");

-- CreateIndex
CREATE INDEX "grants_series_id_idx" ON "grants"("series_id");

-- CreateIndex
CREATE INDEX "grants_event_id_idx" ON "grants"("event_id");

-- CreateIndex
CREATE INDEX "grants_assigned_by_idx" ON "grants"("assigned_by");

-- CreateIndex
CREATE UNIQUE INDEX "grants_user_id_church_id_key" ON "grants"("user_id", "church_id");

-- CreateIndex
CREATE UNIQUE INDEX "grants_user_id_organiser_id_key" ON "grants"("user_id", "organiser_id");

-- CreateIndex
CREATE UNIQUE INDEX "grants_user_id_series_id_key" ON "grants"("user_id", "series_id");

-- CreateIndex
CREATE UNIQUE INDEX "grants_user_id_event_id_key" ON "grants"("user_id", "event_id");

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_organiser_id_fkey" FOREIGN KEY ("organiser_id") REFERENCES "organisers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

