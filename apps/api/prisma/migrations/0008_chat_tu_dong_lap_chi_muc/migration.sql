-- Hội thoại AI có ảnh đính kèm và tách theo loại (hỏi đáp / kịch bản).
ALTER TABLE "AiConversation" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'kb';
ALTER TABLE "AiMessage" ADD COLUMN "attachments" JSONB NOT NULL DEFAULT '[]';
DROP INDEX IF EXISTS "AiConversation_userId_createdAt_idx";
CREATE INDEX "AiConversation_userId_kind_createdAt_idx" ON "AiConversation"("userId", "kind", "createdAt");

-- Đủ chỗ cho câu trả lời chi tiết và token suy luận của model.
UPDATE "AiFeature" SET "maxTokens" = 6000 WHERE "useCase" = 'kb_answer';
UPDATE "AiFeature" SET "maxTokens" = 2000 WHERE "useCase" = 'reply_draft';
UPDATE "AiFeature" SET "maxTokens" = 8000 WHERE "useCase" IN ('content_draft', 'ocr');

-- Tài liệu không còn bước duyệt: bản đang chờ được đưa vào hàng đợi lập chỉ mục, trang scan chạy OCR tự động.
UPDATE "KnowledgeVersion" SET "ocrState" = 'processing'
  WHERE status IN ('draft', 'pending_review', 'changes_requested') AND "ocrState" IN ('needed', 'review', 'processing');
UPDATE "KnowledgeVersion" SET status = 'approved', "extractWarning" = NULL
  WHERE status IN ('draft', 'pending_review', 'changes_requested') AND ("ocrState" IS NULL OR "ocrState" = 'verified') AND "extractedText" IS NOT NULL;
UPDATE "KnowledgeVersion" SET "reviewDueAt" = NULL;
