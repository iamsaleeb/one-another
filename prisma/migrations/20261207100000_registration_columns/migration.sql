-- Registration rules move out of the events.metadata JSON into columns, so
-- the database checks them and a malformed blob can no longer read as "no
-- capacity limit". An Attendee's chosen days get a column of their own.
-- No backfill: the app is not live. Keys left in metadata are ignored.

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "allow_partial_days" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "capacity" INTEGER,
ADD COLUMN     "collect_notes" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "collect_phone" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "events" ADD CONSTRAINT "events_capacity_positive"
  CHECK ("capacity" IS NULL OR "capacity" > 0);

-- AlterTable
ALTER TABLE "event_attendees" DROP COLUMN "metadata",
ADD COLUMN     "selected_days" TEXT[] DEFAULT ARRAY[]::TEXT[];
