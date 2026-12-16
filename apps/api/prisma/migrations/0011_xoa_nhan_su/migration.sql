-- Xóa nhân sự: ẩn khỏi danh sách, giữ bản ghi để nhật ký và lịch sử vẫn truy vết được.
ALTER TABLE "User" ADD COLUMN "deletedAt" TIMESTAMP(3);
