-- An Event's metadata now holds only its Category details: the fields only its
-- Category has, stored as { v, ...fields } and checked against the Category's
-- definition in code. No backfill: the app is not live, and a value that no
-- longer reads is left out of the page, not repaired.

-- AlterTable
ALTER TABLE "events" RENAME COLUMN "metadata" TO "category_details";
ALTER TABLE "events" ALTER COLUMN "category_details" SET DEFAULT '{}';
