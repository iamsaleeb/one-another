-- "Hosted by" is derived from the Organiser, or the Church when there is none
-- (see ADR 0003). The app is not live, so nothing is carried over.

-- AlterTable
ALTER TABLE "events" DROP COLUMN "host";

-- AlterTable
ALTER TABLE "series" DROP COLUMN "host";

