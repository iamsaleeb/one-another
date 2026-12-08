-- Exactly the column resource_type names is set. One statement, so the old
-- constraint is never dropped without the new one in place.
ALTER TABLE "access_requests"
  DROP CONSTRAINT "access_requests_one_resource_check",
  ADD CONSTRAINT "access_requests_one_resource_check" CHECK (
    ("resource_type" = 'EVENT'     AND "event_id"     IS NOT NULL AND "series_id" IS NULL AND "church_id" IS NULL AND "organiser_id" IS NULL) OR
    ("resource_type" = 'SERIES'    AND "series_id"    IS NOT NULL AND "event_id"  IS NULL AND "church_id" IS NULL AND "organiser_id" IS NULL) OR
    ("resource_type" = 'CHURCH'    AND "church_id"    IS NOT NULL AND "event_id"  IS NULL AND "series_id" IS NULL AND "organiser_id" IS NULL) OR
    ("resource_type" = 'ORGANISER' AND "organiser_id" IS NOT NULL AND "event_id"  IS NULL AND "series_id" IS NULL AND "church_id" IS NULL)
  );
