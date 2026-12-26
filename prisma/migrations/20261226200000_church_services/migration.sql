-- CreateEnum
CREATE TYPE "passion_week_day" AS ENUM ('LAZARUS_SATURDAY', 'PALM_SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'COVENANT_THURSDAY', 'GOOD_FRIDAY', 'BRIGHT_SATURDAY', 'EASTER_SUNDAY');

-- DropForeignKey
ALTER TABLE "service_times" DROP CONSTRAINT "service_times_church_id_fkey";

-- AlterTable
ALTER TABLE "churches" ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'Australia/Sydney';

-- DropTable
DROP TABLE "service_times";

-- DropEnum
DROP TYPE "service_time_type";

-- CreateTable
CREATE TABLE "weekly_services" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "day" "day_of_week" NOT NULL,
    "name" TEXT NOT NULL,
    "custom_name" TEXT NOT NULL DEFAULT '',
    "language" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "start_time" TEXT NOT NULL,
    "end_time" TEXT,

    CONSTRAINT "weekly_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weekly_service_cancellations" (
    "id" TEXT NOT NULL,
    "weekly_service_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,

    CONSTRAINT "weekly_service_cancellations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feast_services" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "start_time" TEXT NOT NULL,
    "end_time" TEXT,

    CONSTRAINT "feast_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feast_service_cancellations" (
    "id" TEXT NOT NULL,
    "feast_service_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,

    CONSTRAINT "feast_service_cancellations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "passion_week_services" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "day" "passion_week_day" NOT NULL,
    "name" TEXT NOT NULL,
    "custom_name" TEXT NOT NULL DEFAULT '',
    "language" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "start_time" TEXT NOT NULL,
    "end_time" TEXT,

    CONSTRAINT "passion_week_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dated_services" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "custom_name" TEXT NOT NULL DEFAULT '',
    "language" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "start_time" TEXT NOT NULL,
    "end_time" TEXT,

    CONSTRAINT "dated_services_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "weekly_services_church_id_day_name_custom_name_start_time_l_key" ON "weekly_services"("church_id", "day", "name", "custom_name", "start_time", "language", "note");

-- CreateIndex
CREATE UNIQUE INDEX "weekly_service_cancellations_weekly_service_id_date_key" ON "weekly_service_cancellations"("weekly_service_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "feast_services_church_id_name_start_time_language_note_key" ON "feast_services"("church_id", "name", "start_time", "language", "note");

-- CreateIndex
CREATE UNIQUE INDEX "feast_service_cancellations_feast_service_id_date_key" ON "feast_service_cancellations"("feast_service_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "passion_week_services_church_id_day_name_custom_name_start__key" ON "passion_week_services"("church_id", "day", "name", "custom_name", "start_time", "language", "note");

-- CreateIndex
CREATE UNIQUE INDEX "dated_services_church_id_date_name_custom_name_start_time_l_key" ON "dated_services"("church_id", "date", "name", "custom_name", "start_time", "language", "note");

-- AddForeignKey
ALTER TABLE "weekly_services" ADD CONSTRAINT "weekly_services_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_service_cancellations" ADD CONSTRAINT "weekly_service_cancellations_weekly_service_id_fkey" FOREIGN KEY ("weekly_service_id") REFERENCES "weekly_services"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feast_services" ADD CONSTRAINT "feast_services_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feast_service_cancellations" ADD CONSTRAINT "feast_service_cancellations_feast_service_id_fkey" FOREIGN KEY ("feast_service_id") REFERENCES "feast_services"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "passion_week_services" ADD CONSTRAINT "passion_week_services_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dated_services" ADD CONSTRAINT "dated_services_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

