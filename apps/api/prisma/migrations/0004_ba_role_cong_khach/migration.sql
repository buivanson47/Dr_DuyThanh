-- Nghiệp vụ v1.2: ba role (Admin, Nhân viên, Khách hàng), một nhóm Nhân viên, cổng khách, khuyến mại.

-- 1. Tài khoản: mỗi người đúng một role; bác sĩ là Admin được đánh dấu isDoctor.
ALTER TABLE "User" ADD COLUMN "isDoctor" BOOLEAN NOT NULL DEFAULT false;
UPDATE "User" SET "isDoctor" = true WHERE 'DOCTOR' = ANY("roles"::text[]);
UPDATE "User" u SET "isDoctor" = true FROM "Resource" r WHERE r."userId" = u."id" AND r."kind" = 'DOCTOR';
ALTER TABLE "User" ADD COLUMN "role_new" TEXT;
UPDATE "User" SET "role_new" = CASE
  WHEN "isDoctor" OR 'ADMIN' = ANY("roles"::text[]) THEN 'ADMIN'
  WHEN 'STAFF' = ANY("roles"::text[]) THEN 'STAFF'
  ELSE 'CUSTOMER' END;
ALTER TABLE "User" DROP COLUMN "roles", DROP COLUMN "groups";

-- 2. Phiên cũ gắn với mô hình role cũ: thu hồi để đăng nhập lại.
UPDATE "Session" SET "revokedAt" = now() WHERE "revokedAt" IS NULL;
ALTER TABLE "Session" DROP COLUMN "activeRole";

-- 3. Phạm vi tài liệu: "chỉ bác sĩ" thành "chỉ Admin".
ALTER TABLE "KnowledgeDoc" ALTER COLUMN "audience" TYPE TEXT[] USING "audience"::text[];
UPDATE "KnowledgeDoc" SET "audience" = ARRAY(SELECT DISTINCT x FROM unnest(array_replace("audience", 'DOCTOR', 'ADMIN')) AS x);

-- 4. Đổi enum.
ALTER TYPE "Role" RENAME TO "Role_old";
CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'STAFF', 'ADMIN');
ALTER TABLE "User" ADD COLUMN "role" "Role";
UPDATE "User" SET "role" = "role_new"::"Role";
ALTER TABLE "User" ALTER COLUMN "role" SET NOT NULL;
ALTER TABLE "User" DROP COLUMN "role_new";
ALTER TABLE "KnowledgeDoc" ALTER COLUMN "audience" TYPE "Role"[] USING "audience"::"Role"[];
DROP TYPE "Role_old";
DROP TYPE "StaffGroup";

-- 5. Ẩn khách có lý do, duyệt dự phòng, link giới hạn, người tạo yêu cầu lịch.
ALTER TABLE "Contact" ADD COLUMN "hiddenAt" TIMESTAMP(3), ADD COLUMN "hiddenReason" TEXT;
ALTER TABLE "ServiceEpisode" ADD COLUMN "approvedAsBackup" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "LinkToken" ADD COLUMN "limited" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Appointment" ADD COLUMN "createdByUserId" TEXT;
CREATE INDEX "Appointment_createdByUserId_idx" ON "Appointment"("createdByUserId");

-- 6. Cổng khách.
CREATE TABLE "CustomerAccount" (
  "id" TEXT PRIMARY KEY, "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "phone" TEXT NOT NULL UNIQUE, "privacyVersion" TEXT NOT NULL, "marketingOptIn" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TYPE "CustomerLinkStatus" AS ENUM ('pending', 'verified', 'rejected', 'revoked');
CREATE TABLE "CustomerLink" (
  "id" TEXT PRIMARY KEY, "code" TEXT NOT NULL UNIQUE,
  "accountId" TEXT NOT NULL REFERENCES "CustomerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "contactId" TEXT REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "status" "CustomerLinkStatus" NOT NULL DEFAULT 'pending', "method" TEXT NOT NULL, "evidence" TEXT, "note" TEXT,
  "decidedBy" TEXT, "decidedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CustomerLink_accountId_status_idx" ON "CustomerLink"("accountId", "status");
CREATE INDEX "CustomerLink_contactId_status_idx" ON "CustomerLink"("contactId", "status");
CREATE TYPE "InboxStatus" AS ENUM ('unread', 'read', 'archived');
CREATE TABLE "CustomerNotification" (
  "id" TEXT PRIMARY KEY, "dedupKey" TEXT NOT NULL UNIQUE,
  "accountId" TEXT NOT NULL REFERENCES "CustomerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "contactId" TEXT NOT NULL, "appointmentId" TEXT, "apptVersion" INTEGER, "kind" TEXT NOT NULL, "title" TEXT NOT NULL, "body" TEXT NOT NULL,
  "status" "InboxStatus" NOT NULL DEFAULT 'unread', "readAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CustomerNotification_accountId_status_createdAt_idx" ON "CustomerNotification"("accountId", "status", "createdAt");
CREATE INDEX "CustomerNotification_appointmentId_status_idx" ON "CustomerNotification"("appointmentId", "status");
CREATE TABLE "PasswordResetToken" (
  "id" TEXT PRIMARY KEY, "tokenHash" TEXT NOT NULL UNIQUE, "userId" TEXT NOT NULL, "issuedBy" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL, "usedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. Khuyến mại.
CREATE TYPE "CampaignStatus" AS ENUM ('draft', 'pending_review', 'approved', 'scheduled', 'sent', 'cancelled', 'expired');
CREATE TABLE "PromoCampaign" (
  "id" TEXT PRIMARY KEY, "code" TEXT NOT NULL UNIQUE, "title" TEXT NOT NULL, "body" TEXT NOT NULL, "terms" TEXT, "expiresAt" TIMESTAMP(3) NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1, "status" "CampaignStatus" NOT NULL DEFAULT 'draft', "hasMedicalClaim" BOOLEAN NOT NULL DEFAULT true,
  "clinicalApprovedVersion" INTEGER, "clinicalBy" TEXT, "opsApprovedVersion" INTEGER, "opsBy" TEXT, "reviewNote" TEXT,
  "scheduledFor" TIMESTAMP(3), "sentAt" TIMESTAMP(3), "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "PromoRecipient" (
  "id" TEXT PRIMARY KEY, "campaignId" TEXT NOT NULL REFERENCES "PromoCampaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "accountId" TEXT NOT NULL REFERENCES "CustomerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "status" TEXT NOT NULL DEFAULT 'pending', "skipReason" TEXT, "sentAt" TIMESTAMP(3), "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "PromoRecipient_campaignId_accountId_key" ON "PromoRecipient"("campaignId", "accountId");
CREATE INDEX "PromoRecipient_accountId_status_idx" ON "PromoRecipient"("accountId", "status");

INSERT INTO "ModuleFlag" ("key", "enabled", "gateNote", "updatedAt")
VALUES ('promotions', false, 'Bật sau nhắc lịch: cần chốt thời điểm mở khuyến mại (DEC-03).', now())
ON CONFLICT ("key") DO NOTHING;
