-- AlterEnum
ALTER TYPE "notification_type" ADD VALUE 'CHURCH_NEW_EVENTS';

-- AlterTable
ALTER TABLE "events" ADD COLUMN     "published_at" TIMESTAMP(3);
