-- Đồng bộ hộp thư Messenger: khách nhắn trang Facebook thành hồ sơ khách + lịch sử trao đổi.
ALTER TABLE "ChannelIdentity"
  ADD COLUMN "displayName" TEXT,
  ADD COLUMN "avatarUrl" TEXT,
  ADD COLUMN "threadId" TEXT,
  ADD COLUMN "threadUrl" TEXT,
  ADD COLUMN "lastMessageAt" TIMESTAMP(3),
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Activity" ADD COLUMN "externalId" TEXT;
CREATE UNIQUE INDEX "Activity_externalId_key" ON "Activity"("externalId");
ALTER TABLE "Channel"
  ADD COLUMN "inboxCursor" TIMESTAMP(3),
  ADD COLUMN "inboxAttemptAt" TIMESTAMP(3),
  ADD COLUMN "inboxSyncAt" TIMESTAMP(3),
  ADD COLUMN "inboxError" TEXT;
