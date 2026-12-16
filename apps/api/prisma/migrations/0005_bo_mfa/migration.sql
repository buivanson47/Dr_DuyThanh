-- Hệ thống không dùng xác thực hai lớp.
ALTER TABLE "User" DROP COLUMN "mfaSecret", DROP COLUMN "mfaEnabledAt", DROP COLUMN "mfaLastStep";
