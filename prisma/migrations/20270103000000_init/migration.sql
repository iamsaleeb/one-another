-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "passion_week_day" AS ENUM ('LAZARUS_SATURDAY', 'PALM_SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'COVENANT_THURSDAY', 'GOOD_FRIDAY', 'BRIGHT_SATURDAY', 'EASTER_SUNDAY');

-- CreateEnum
CREATE TYPE "delivery_channel" AS ENUM ('PUSH');

-- CreateEnum
CREATE TYPE "delivery_status" AS ENUM ('PENDING', 'SENT', 'SKIPPED', 'FAILED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "platform_role" AS ENUM ('PLATFORM_ADMIN');

-- CreateEnum
CREATE TYPE "grant_role" AS ENUM ('CHURCH_ADMIN', 'CHURCH_TEAM', 'ORGANISER_ADMIN', 'ORGANISER_TEAM', 'SERIES_MANAGER', 'SERIES_EDITOR', 'SERIES_HELPER', 'EVENT_MANAGER', 'EVENT_EDITOR', 'EVENT_HELPER');

-- CreateEnum
CREATE TYPE "cadence" AS ENUM ('WEEKLY', 'BIWEEKLY', 'MONTHLY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "question_type" AS ENUM ('PHONE', 'SHORT_TEXT', 'LONG_TEXT', 'YES_NO', 'MULTIPLE_CHOICE', 'FILE_UPLOAD');

-- CreateEnum
CREATE TYPE "notification_type" AS ENUM ('EVENT_REMINDER', 'NEW_SERIES_SESSION', 'EVENT_CANCELLED', 'ROLE_REQUEST_RECEIVED', 'ROLE_REQUEST_OUTCOME', 'ROLE_GRANTED', 'ROLE_REMOVED', 'EVENT_CHANGED', 'EVENT_BACK_ON', 'CHURCH_NEW_EVENTS', 'EVENT_REGISTRATIONS', 'NUDGE_SAVED_NOT_JOINED', 'NUDGE_DRAFT_UNPUBLISHED', 'NUDGE_REQUESTS_WAITING', 'NUDGE_GET_STARTED', 'CONTENT_REMOVED', 'CONTENT_REPORTED', 'SERIES_CANCELLED', 'SERIES_BACK_ON');

-- CreateEnum
CREATE TYPE "day_of_week" AS ENUM ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY');

-- CreateEnum
CREATE TYPE "resource_type" AS ENUM ('EVENT', 'SERIES', 'CHURCH', 'ORGANISER');

-- CreateEnum
CREATE TYPE "access_request_status" AS ENUM ('PENDING', 'APPROVED', 'DENIED', 'CANCELLED', 'REVOKED');

-- CreateEnum
CREATE TYPE "report_target_type" AS ENUM ('EVENT', 'SERIES', 'ORGANISER', 'CHURCH', 'USER');

-- CreateEnum
CREATE TYPE "report_reason" AS ENUM ('OFFENSIVE', 'HARASSMENT', 'SEXUAL', 'VIOLENT', 'SPAM', 'OTHER');

-- CreateEnum
CREATE TYPE "report_status" AS ENUM ('OPEN', 'DISMISSED', 'HANDLED', 'REMOVED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "email_verified" TIMESTAMP(3),
    "image" TEXT,
    "phone" TEXT,
    "date_of_birth" TIMESTAMP(3),
    "onboarding_completed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_account_id" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("provider","provider_account_id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "session_token" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "verification_tokens" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "verification_tokens_pkey" PRIMARY KEY ("identifier","token")
);

-- CreateTable
CREATE TABLE "churches" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address_id" TEXT,
    "phone" TEXT,
    "website" TEXT,
    "photo_url" TEXT,
    "description" TEXT NOT NULL,
    "founded" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Australia/Sydney',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "churches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organisers" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "photo_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organisers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "addresses" (
    "id" TEXT NOT NULL,
    "street" TEXT NOT NULL,
    "suburb" TEXT,
    "city" TEXT NOT NULL,
    "state" TEXT,
    "postcode" TEXT,

    CONSTRAINT "addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weekly_services" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "day" "day_of_week" NOT NULL,
    "name" TEXT NOT NULL,
    "custom_name" TEXT NOT NULL DEFAULT '',
    "language" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "start_time" TEXT NOT NULL,
    "end_time" TEXT,

    CONSTRAINT "weekly_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weekly_service_cancellations" (
    "id" TEXT NOT NULL,
    "weekly_service_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,

    CONSTRAINT "weekly_service_cancellations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feast_services" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "start_time" TEXT NOT NULL,
    "end_time" TEXT,

    CONSTRAINT "feast_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feast_service_cancellations" (
    "id" TEXT NOT NULL,
    "feast_service_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,

    CONSTRAINT "feast_service_cancellations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "passion_week_services" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "day" "passion_week_day" NOT NULL,
    "name" TEXT NOT NULL,
    "custom_name" TEXT NOT NULL DEFAULT '',
    "language" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "start_time" TEXT NOT NULL,
    "end_time" TEXT,

    CONSTRAINT "passion_week_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dated_services" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "custom_name" TEXT NOT NULL DEFAULT '',
    "language" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "start_time" TEXT NOT NULL,
    "end_time" TEXT,

    CONSTRAINT "dated_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "series" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "cadence" "cadence" NOT NULL,
    "location" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "photo_url" TEXT,
    "church_id" TEXT NOT NULL,
    "organiser_id" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "cancellation_reason" TEXT,
    "removed_at" TIMESTAMP(3),
    "removed_by_id" TEXT,
    "removal_reason" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "series_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" TEXT NOT NULL,
    "datetime" TIMESTAMP(3),
    "end_datetime" TIMESTAMP(3),
    "timezone" TEXT,
    "title" TEXT NOT NULL,
    "location" TEXT,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "photo_url" TEXT,
    "is_draft" BOOLEAN NOT NULL DEFAULT false,
    "requires_registration" BOOLEAN NOT NULL DEFAULT false,
    "capacity" INTEGER,
    "allow_partial_days" BOOLEAN NOT NULL DEFAULT false,
    "category_details" JSONB NOT NULL DEFAULT '{}',
    "price" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "cancellation_reason" TEXT,
    "published_at" TIMESTAMP(3),
    "removed_at" TIMESTAMP(3),
    "removed_by_id" TEXT,
    "removal_reason" TEXT,
    "church_id" TEXT NOT NULL,
    "organiser_id" TEXT,
    "series_id" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_attendees" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "selected_days" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_attendees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "question_library_items" (
    "id" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "type" "question_type" NOT NULL,
    "label" TEXT NOT NULL,
    "options" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "question_library_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_questions" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "library_item_id" TEXT,
    "type" "question_type" NOT NULL,
    "label" TEXT NOT NULL,
    "options" TEXT[],
    "required" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_attendee_responses" (
    "id" TEXT NOT NULL,
    "event_attendee_id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,
    "answer" TEXT,
    "file_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_attendee_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "church_followers" (
    "id" TEXT NOT NULL,
    "church_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "church_followers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "series_followers" (
    "id" TEXT NOT NULL,
    "series_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "series_followers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_devices" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "fid" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "notification_type" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "config" JSONB,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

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
    "actor_id" TEXT,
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

-- CreateTable
CREATE TABLE "saved_events" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_role_assignments" (
    "user_id" TEXT NOT NULL,
    "role" "platform_role" NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by" TEXT,

    CONSTRAINT "platform_role_assignments_pkey" PRIMARY KEY ("user_id","role")
);

-- CreateTable
CREATE TABLE "grants" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "grant_role" NOT NULL,
    "church_id" TEXT,
    "organiser_id" TEXT,
    "series_id" TEXT,
    "event_id" TEXT,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by" TEXT,

    CONSTRAINT "grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_requests" (
    "id" TEXT NOT NULL,
    "requester_id" TEXT NOT NULL,
    "resource_type" "resource_type" NOT NULL,
    "event_id" TEXT,
    "series_id" TEXT,
    "church_id" TEXT,
    "organiser_id" TEXT,
    "message" TEXT,
    "status" "access_request_status" NOT NULL DEFAULT 'PENDING',
    "reviewed_by" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "granted_role" "grant_role",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "access_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "id" TEXT NOT NULL,
    "reporter_id" TEXT,
    "target_type" "report_target_type" NOT NULL,
    "target_id" TEXT NOT NULL,
    "reported_user_id" TEXT,
    "reason" "report_reason" NOT NULL,
    "note" TEXT,
    "snapshot" JSONB NOT NULL,
    "status" "report_status" NOT NULL DEFAULT 'OPEN',
    "resolved_by_id" TEXT,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_session_token_key" ON "sessions"("session_token");

-- CreateIndex
CREATE UNIQUE INDEX "churches_address_id_key" ON "churches"("address_id");

-- CreateIndex
CREATE UNIQUE INDEX "organisers_church_id_name_key" ON "organisers"("church_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "organisers_id_church_id_key" ON "organisers"("id", "church_id");

-- CreateIndex
CREATE UNIQUE INDEX "weekly_services_church_id_day_name_custom_name_start_time_l_key" ON "weekly_services"("church_id", "day", "name", "custom_name", "start_time", "language", "note");

-- CreateIndex
CREATE UNIQUE INDEX "weekly_service_cancellations_weekly_service_id_date_key" ON "weekly_service_cancellations"("weekly_service_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "feast_services_church_id_name_start_time_language_note_key" ON "feast_services"("church_id", "name", "start_time", "language", "note");

-- CreateIndex
CREATE UNIQUE INDEX "feast_service_cancellations_feast_service_id_date_key" ON "feast_service_cancellations"("feast_service_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "passion_week_services_church_id_day_name_custom_name_start__key" ON "passion_week_services"("church_id", "day", "name", "custom_name", "start_time", "language", "note");

-- CreateIndex
CREATE UNIQUE INDEX "dated_services_church_id_date_name_custom_name_start_time_l_key" ON "dated_services"("church_id", "date", "name", "custom_name", "start_time", "language", "note");

-- CreateIndex
CREATE INDEX "series_church_id_idx" ON "series"("church_id");

-- CreateIndex
CREATE INDEX "series_organiser_id_idx" ON "series"("organiser_id");

-- CreateIndex
CREATE INDEX "series_created_by_id_idx" ON "series"("created_by_id");

-- CreateIndex
CREATE INDEX "events_datetime_is_draft_idx" ON "events"("datetime", "is_draft");

-- CreateIndex
CREATE INDEX "events_end_datetime_is_draft_idx" ON "events"("end_datetime", "is_draft");

-- CreateIndex
CREATE INDEX "events_church_id_idx" ON "events"("church_id");

-- CreateIndex
CREATE INDEX "events_organiser_id_idx" ON "events"("organiser_id");

-- CreateIndex
CREATE INDEX "events_series_id_idx" ON "events"("series_id");

-- CreateIndex
CREATE INDEX "events_created_by_id_idx" ON "events"("created_by_id");

-- CreateIndex
CREATE INDEX "events_category_idx" ON "events"("category");

-- CreateIndex
CREATE INDEX "event_attendees_user_id_idx" ON "event_attendees"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_attendees_event_id_user_id_key" ON "event_attendees"("event_id", "user_id");

-- CreateIndex
CREATE INDEX "question_library_items_created_by_id_idx" ON "question_library_items"("created_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "question_library_items_created_by_id_label_type_key" ON "question_library_items"("created_by_id", "label", "type");

-- CreateIndex
CREATE INDEX "event_questions_event_id_idx" ON "event_questions"("event_id");

-- CreateIndex
CREATE INDEX "event_questions_event_id_order_idx" ON "event_questions"("event_id", "order");

-- CreateIndex
CREATE INDEX "event_attendee_responses_question_id_idx" ON "event_attendee_responses"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_attendee_responses_event_attendee_id_question_id_key" ON "event_attendee_responses"("event_attendee_id", "question_id");

-- CreateIndex
CREATE INDEX "church_followers_user_id_idx" ON "church_followers"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "church_followers_church_id_user_id_key" ON "church_followers"("church_id", "user_id");

-- CreateIndex
CREATE INDEX "series_followers_user_id_idx" ON "series_followers"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "series_followers_series_id_user_id_key" ON "series_followers"("series_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "push_devices_fid_key" ON "push_devices"("fid");

-- CreateIndex
CREATE INDEX "push_devices_user_id_platform_idx" ON "push_devices"("user_id", "platform");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_user_id_type_key" ON "notification_preferences"("user_id", "type");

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

-- CreateIndex
CREATE INDEX "saved_events_event_id_idx" ON "saved_events"("event_id");

-- CreateIndex
CREATE UNIQUE INDEX "saved_events_user_id_event_id_key" ON "saved_events"("user_id", "event_id");

-- CreateIndex
CREATE INDEX "grants_church_id_idx" ON "grants"("church_id");

-- CreateIndex
CREATE INDEX "grants_organiser_id_idx" ON "grants"("organiser_id");

-- CreateIndex
CREATE INDEX "grants_series_id_idx" ON "grants"("series_id");

-- CreateIndex
CREATE INDEX "grants_event_id_idx" ON "grants"("event_id");

-- CreateIndex
CREATE INDEX "grants_assigned_by_idx" ON "grants"("assigned_by");

-- CreateIndex
CREATE UNIQUE INDEX "grants_user_id_church_id_key" ON "grants"("user_id", "church_id");

-- CreateIndex
CREATE UNIQUE INDEX "grants_user_id_organiser_id_key" ON "grants"("user_id", "organiser_id");

-- CreateIndex
CREATE UNIQUE INDEX "grants_user_id_series_id_key" ON "grants"("user_id", "series_id");

-- CreateIndex
CREATE UNIQUE INDEX "grants_user_id_event_id_key" ON "grants"("user_id", "event_id");

-- CreateIndex
CREATE INDEX "access_requests_event_id_status_idx" ON "access_requests"("event_id", "status");

-- CreateIndex
CREATE INDEX "access_requests_series_id_status_idx" ON "access_requests"("series_id", "status");

-- CreateIndex
CREATE INDEX "access_requests_church_id_status_idx" ON "access_requests"("church_id", "status");

-- CreateIndex
CREATE INDEX "access_requests_organiser_id_status_idx" ON "access_requests"("organiser_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "access_requests_requester_id_event_id_key" ON "access_requests"("requester_id", "event_id");

-- CreateIndex
CREATE UNIQUE INDEX "access_requests_requester_id_series_id_key" ON "access_requests"("requester_id", "series_id");

-- CreateIndex
CREATE UNIQUE INDEX "access_requests_requester_id_church_id_key" ON "access_requests"("requester_id", "church_id");

-- CreateIndex
CREATE UNIQUE INDEX "access_requests_requester_id_organiser_id_key" ON "access_requests"("requester_id", "organiser_id");

-- CreateIndex
CREATE INDEX "reports_status_target_type_target_id_idx" ON "reports"("status", "target_type", "target_id");

-- CreateIndex
CREATE INDEX "reports_reporter_id_created_at_idx" ON "reports"("reporter_id", "created_at");

-- CreateIndex
CREATE INDEX "reports_reported_user_id_idx" ON "reports"("reported_user_id");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "churches" ADD CONSTRAINT "churches_address_id_fkey" FOREIGN KEY ("address_id") REFERENCES "addresses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organisers" ADD CONSTRAINT "organisers_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_services" ADD CONSTRAINT "weekly_services_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_service_cancellations" ADD CONSTRAINT "weekly_service_cancellations_weekly_service_id_fkey" FOREIGN KEY ("weekly_service_id") REFERENCES "weekly_services"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feast_services" ADD CONSTRAINT "feast_services_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feast_service_cancellations" ADD CONSTRAINT "feast_service_cancellations_feast_service_id_fkey" FOREIGN KEY ("feast_service_id") REFERENCES "feast_services"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "passion_week_services" ADD CONSTRAINT "passion_week_services_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dated_services" ADD CONSTRAINT "dated_services_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_organiser_id_church_id_fkey" FOREIGN KEY ("organiser_id", "church_id") REFERENCES "organisers"("id", "church_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_removed_by_id_fkey" FOREIGN KEY ("removed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_organiser_id_church_id_fkey" FOREIGN KEY ("organiser_id", "church_id") REFERENCES "organisers"("id", "church_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_removed_by_id_fkey" FOREIGN KEY ("removed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "question_library_items" ADD CONSTRAINT "question_library_items_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_questions" ADD CONSTRAINT "event_questions_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_questions" ADD CONSTRAINT "event_questions_library_item_id_fkey" FOREIGN KEY ("library_item_id") REFERENCES "question_library_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendee_responses" ADD CONSTRAINT "event_attendee_responses_event_attendee_id_fkey" FOREIGN KEY ("event_attendee_id") REFERENCES "event_attendees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendee_responses" ADD CONSTRAINT "event_attendee_responses_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "event_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "church_followers" ADD CONSTRAINT "church_followers_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "church_followers" ADD CONSTRAINT "church_followers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series_followers" ADD CONSTRAINT "series_followers_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series_followers" ADD CONSTRAINT "series_followers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_trigger_id_fkey" FOREIGN KEY ("trigger_id") REFERENCES "notification_triggers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_events" ADD CONSTRAINT "saved_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_events" ADD CONSTRAINT "saved_events_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_role_assignments" ADD CONSTRAINT "platform_role_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_organiser_id_fkey" FOREIGN KEY ("organiser_id") REFERENCES "organisers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grants" ADD CONSTRAINT "grants_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_church_id_fkey" FOREIGN KEY ("church_id") REFERENCES "churches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_organiser_id_fkey" FOREIGN KEY ("organiser_id") REFERENCES "organisers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_reported_user_id_fkey" FOREIGN KEY ("reported_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

