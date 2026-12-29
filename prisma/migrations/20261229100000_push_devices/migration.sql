-- FCM tokens can't be turned into Firebase installation ids: devices register
-- again the next time the app opens.
-- DropTable
DROP TABLE "push_tokens";

-- CreateTable
CREATE TABLE "push_devices" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "fid" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "push_devices_fid_key" ON "push_devices"("fid");

-- CreateIndex
CREATE INDEX "push_devices_user_id_platform_idx" ON "push_devices"("user_id", "platform");

-- AddForeignKey
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
