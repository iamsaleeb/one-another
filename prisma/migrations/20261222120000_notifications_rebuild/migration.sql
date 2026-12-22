-- Keep the old table under a new name until its code is replaced. Constraints and
-- indexes are renamed with it, so the new "notifications" table can take their names.
ALTER TABLE "notifications" RENAME TO "legacy_notifications";
ALTER TABLE "legacy_notifications" RENAME CONSTRAINT "notifications_pkey" TO "legacy_notifications_pkey";
ALTER TABLE "legacy_notifications" RENAME CONSTRAINT "notifications_user_id_fkey" TO "legacy_notifications_user_id_fkey";
ALTER INDEX "notifications_scheduled_for_sent_at_cancelled_at_idx" RENAME TO "legacy_notifications_scheduled_for_sent_at_cancelled_at_idx";
ALTER INDEX "notifications_user_id_sent_at_read_at_idx" RENAME TO "legacy_notifications_user_id_sent_at_read_at_idx";
ALTER INDEX "notifications_user_id_type_dedupe_key_key" RENAME TO "legacy_notifications_user_id_type_dedupe_key_key";

-- CreateEnum
CREATE TYPE "delivery_channel" AS ENUM ('PUSH');

-- CreateEnum
CREATE TYPE "delivery_status" AS ENUM ('PENDING', 'SENT', 'SKIPPED', 'FAILED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "notification_triggers" (
    "id" TEXT NOT NULL,
    "type" "notification_type" NOT NULL,
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "fire_at" TIMESTAMP(3) NOT NULL,
    "fired_at" TIMESTAMP(3),
    "withdrawn_at" TIMESTAMP(3),
    "enqueued_at" TIMESTAMP(3),
    "generation" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_triggers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "trigger_id" TEXT NOT NULL,
    "generation" INTEGER NOT NULL,
    "type" "notification_type" NOT NULL,
    "data" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMP(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_deliveries" (
    "id" TEXT NOT NULL,
    "notification_id" TEXT NOT NULL,
    "channel" "delivery_channel" NOT NULL,
    "status" "delivery_status" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "claimed_until" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notification_triggers_enqueued_at_fired_at_withdrawn_at_fir_idx" ON "notification_triggers"("enqueued_at", "fired_at", "withdrawn_at", "fire_at");

-- CreateIndex
CREATE UNIQUE INDEX "notification_triggers_type_key_key" ON "notification_triggers"("type", "key");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_idx" ON "notifications"("user_id", "read_at");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_trigger_id_generation_user_id_key" ON "notifications"("trigger_id", "generation", "user_id");

-- CreateIndex
CREATE INDEX "notification_deliveries_status_created_at_idx" ON "notification_deliveries"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "notification_deliveries_notification_id_channel_key" ON "notification_deliveries"("notification_id", "channel");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_trigger_id_fkey" FOREIGN KEY ("trigger_id") REFERENCES "notification_triggers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

