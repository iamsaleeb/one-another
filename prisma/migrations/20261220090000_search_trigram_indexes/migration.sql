-- pg_trgm splits text into three-letter pieces. Indexing the pieces lets
-- "contains" searches use an index, and lets near-misses be compared. Only
-- Events: the other searched tables are small enough to read whole.

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- CreateIndex
CREATE INDEX "events_title_trgm_idx" ON "events" USING GIN ("title" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "events_location_trgm_idx" ON "events" USING GIN ("location" gin_trgm_ops);
