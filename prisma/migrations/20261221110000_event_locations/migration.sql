-- Coordinates for addresses, and an address for every Event and Series (see
-- ADR 0004).

-- Points in space, with an index. Ships with Postgres.
CREATE EXTENSION IF NOT EXISTS cube;

-- AlterTable
ALTER TABLE "addresses" ADD COLUMN     "google_place_id" TEXT,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "looked_up_at" TIMESTAMP(3);

ALTER TABLE "addresses"
  ADD CONSTRAINT "addresses_coordinates_check" CHECK (
    ("latitude" IS NULL) = ("longitude" IS NULL)
    AND ("latitude" IS NULL OR ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180))
  );

-- Two Churches may share a building.
DROP INDEX "churches_address_id_key";
CREATE INDEX "churches_address_id_idx" ON "churches"("address_id");

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "address_id" TEXT,
ADD COLUMN     "at_church" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "series" ADD COLUMN     "address_id" TEXT,
ADD COLUMN     "at_church" BOOLEAN NOT NULL DEFAULT true,
ALTER COLUMN "location" DROP NOT NULL;

-- At the Church, or at an address of its own: never both.
ALTER TABLE "events" ADD CONSTRAINT "events_place_check"
  CHECK (NOT ("at_church" AND "address_id" IS NOT NULL));
ALTER TABLE "series" ADD CONSTRAINT "series_place_check"
  CHECK (NOT ("at_church" AND "address_id" IS NOT NULL));

-- CreateIndex
CREATE UNIQUE INDEX "addresses_google_place_id_key" ON "addresses"("google_place_id");
CREATE INDEX "events_address_id_idx" ON "events"("address_id");
CREATE INDEX "series_address_id_idx" ON "series"("address_id");

-- Finds the addresses within a distance of a point, from where each is on a
-- globe of radius 1. Searches must use exactly this expression (see
-- domains/locations/dal/nearby.ts). Prisma can't describe an index on an
-- expression, so it lives only here.
CREATE INDEX "addresses_globe_idx" ON "addresses"
  USING gist (cube(ARRAY[
    cos(radians("latitude")) * cos(radians("longitude")),
    cos(radians("latitude")) * sin(radians("longitude")),
    sin(radians("latitude"))
  ]))
  WHERE "latitude" IS NOT NULL;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_address_id_fkey" FOREIGN KEY ("address_id") REFERENCES "addresses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "events" ADD CONSTRAINT "events_address_id_fkey" FOREIGN KEY ("address_id") REFERENCES "addresses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- What people typed as a location stays, as details beside the address. An
-- Event still to come is now at its Church; one that is over keeps only its
-- text, since nobody recorded where it was.
UPDATE "events" SET "at_church" = false
WHERE NOT "is_draft" AND COALESCE("end_datetime", "datetime") < now() AT TIME ZONE 'UTC';
