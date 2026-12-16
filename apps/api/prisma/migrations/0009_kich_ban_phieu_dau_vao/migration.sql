-- Thông tin đầu vào của kịch bản (kênh, chủ đề, thời lượng...), nhập trước khi chat.
ALTER TABLE "AiConversation" ADD COLUMN "brief" JSONB;
