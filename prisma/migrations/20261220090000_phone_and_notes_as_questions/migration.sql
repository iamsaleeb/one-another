-- An Event asks for a phone number or dietary needs with a question, like
-- anything else. The app is not live, so nothing is carried over.

-- AlterEnum
ALTER TYPE "question_type" ADD VALUE 'PHONE' BEFORE 'SHORT_TEXT';

-- AlterTable
ALTER TABLE "events" DROP COLUMN "collect_phone",
DROP COLUMN "collect_notes";

-- AlterTable
ALTER TABLE "event_attendees" DROP COLUMN "phone",
DROP COLUMN "notes";
