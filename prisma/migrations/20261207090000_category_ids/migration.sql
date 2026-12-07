-- An Event or Series stores its Category's stable id (e.g. CAMP), not its
-- label: labels live in code (domains/events/categories), so renaming one
-- never touches data. No backfill beyond mapping the labels already in use:
-- the app is not live.

-- AlterTable
ALTER TABLE "events" RENAME COLUMN "tag" TO "category";
ALTER TABLE "series" RENAME COLUMN "tag" TO "category";

UPDATE "events" SET "category" = CASE "category"
  WHEN 'Youth Meeting' THEN 'YOUTH_MEETING'
  WHEN 'Bible Study' THEN 'BIBLE_STUDY'
  WHEN 'Servants Meeting' THEN 'SERVANTS_MEETING'
  WHEN 'Camp' THEN 'CAMP'
  ELSE "category"
END;
UPDATE "series" SET "category" = CASE "category"
  WHEN 'Youth Meeting' THEN 'YOUTH_MEETING'
  WHEN 'Bible Study' THEN 'BIBLE_STUDY'
  WHEN 'Servants Meeting' THEN 'SERVANTS_MEETING'
  WHEN 'Camp' THEN 'CAMP'
  ELSE "category"
END;

-- CreateIndex
CREATE INDEX "events_category_idx" ON "events"("category");
