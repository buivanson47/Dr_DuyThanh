-- Kênh & đồng bộ thành quản lý kênh mạng xã hội. SMS không phải kênh mạng xã hội, cấu hình nằm ở smsAdapter trong worker.
DELETE FROM "Channel" WHERE "platform" = 'sms';
UPDATE "Channel" SET "status" = 'not_connected', "note" = NULL;
ALTER TABLE "Channel" DROP COLUMN "checks",
  ADD COLUMN "url" TEXT,
  ADD COLUMN "secret" TEXT,
  ADD COLUMN "accountName" TEXT,
  ADD COLUMN "followers" INTEGER,
  ADD COLUMN "posts" INTEGER,
  ADD COLUMN "likes" INTEGER,
  ADD COLUMN "lastSyncAt" TIMESTAMP(3),
  ADD COLUMN "lastAttemptAt" TIMESTAMP(3),
  ADD COLUMN "lastError" TEXT,
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ALTER COLUMN "status" SET DEFAULT 'not_connected';
UPDATE "Channel" SET "url" = 'https://www.facebook.com/drduythanhhn' WHERE "platform" = 'facebook';
CREATE UNIQUE INDEX "Channel_platform_pageId_key" ON "Channel"("platform", "pageId");
