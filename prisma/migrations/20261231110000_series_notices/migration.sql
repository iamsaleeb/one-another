-- AlterEnum
-- This migration adds more than one value to an enum.


ALTER TYPE "notification_type" ADD VALUE 'SERIES_CANCELLED';
ALTER TYPE "notification_type" ADD VALUE 'SERIES_BACK_ON';
