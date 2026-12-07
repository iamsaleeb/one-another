-- Organisers (see docs/adr/0003). The composite foreign keys from events and
-- series keep an Organiser in its Event's own Church; they are skipped while
-- organiser_id is null. ON DELETE RESTRICT: deleting an Organiser hands its
-- Events and Series back to the Church first (SET NULL would null church_id).

-- CreateEnum
CREATE TYPE "organiser_role" AS ENUM ('ORGANISER_MANAGER', 'ORGANISER_EVENT_CREATOR');

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "organiser_id" TEXT;

-- AlterTable
ALTER TABLE "series" ADD COLUMN     "organiser_id" TEXT;

-- CreateTable
CREATE TABLE "organisers" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "photo_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organisers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organiser_memberships" (
    "user_id" TEXT NOT NULL,
    "organiser_id" TEXT NOT NULL,
    "role" "organiser_role" NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by" TEXT,

    CONSTRAINT "organiser_memberships_pkey" PRIMARY KEY ("user_id","organiser_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organisers_church_id_name_key" ON "organisers"("church_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "organisers_id_church_id_key" ON "organisers"("id", "church_id");

-- CreateIndex
CREATE INDEX "organiser_memberships_organiser_id_idx" ON "organiser_memberships"("organiser_id");

-- CreateIndex
CREATE INDEX "events_organiser_id_idx" ON "events"("organiser_id");

-- CreateIndex
CREATE INDEX "series_organiser_id_idx" ON "series"("organiser_id");

-- AddForeignKey
ALTER TABLE "organisers" ADD CONSTRAINT "organisers_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_organiser_id_church_id_fkey" FOREIGN KEY ("organiser_id", "church_id") REFERENCES "organisers"("id", "church_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_organiser_id_church_id_fkey" FOREIGN KEY ("organiser_id", "church_id") REFERENCES "organisers"("id", "church_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organiser_memberships" ADD CONSTRAINT "organiser_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organiser_memberships" ADD CONSTRAINT "organiser_memberships_organiser_id_fkey" FOREIGN KEY ("organiser_id") REFERENCES "organisers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

