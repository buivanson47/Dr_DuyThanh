-- Cấu hình AI theo từng tính năng, embedding bằng pgvector, OCR từng trang. Theo CHOT_MODEL_AI.md.
CREATE EXTENSION IF NOT EXISTS vector;

-- Mỗi tính năng có model, provider và tham số riêng. AiPolicy chỉ còn công tắc chung và cap tháng.
CREATE TABLE "AiFeature" (
  "useCase"     TEXT PRIMARY KEY,
  "enabled"     BOOLEAN NOT NULL DEFAULT false,
  "model"       TEXT NOT NULL,
  "providers"   TEXT[] NOT NULL,
  "temperature" DOUBLE PRECISION,
  "maxTokens"   INTEGER,
  "dimensions"  INTEGER,
  "updatedBy"   TEXT,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Trích lead gửi chat cá nhân nên mặc định tắt cho tới khi qua gate dữ liệu (kế hoạch mục 6.3).
INSERT INTO "AiFeature" ("useCase", "enabled", "model", "providers", "temperature", "maxTokens", "dimensions") VALUES
  ('kb_answer',     true,  'openai/gpt-6-luna',          ARRAY['azure'],                              0.1, 900,  NULL),
  ('reply_draft',   true,  'openai/gpt-6-luna',          ARRAY['azure'],                              0.1, 900,  NULL),
  ('lead_extract',  false, 'openai/gpt-6-luna',          ARRAY['azure'],                              0.1, 900,  NULL),
  ('content_draft', true,  'openai/gpt-6-luna',          ARRAY['azure'],                              0.7, 2500, NULL),
  ('ocr',           true,  'anthropic/claude-haiku-5.5', ARRAY['amazon-bedrock'],                     0,   3500, NULL),
  ('embedding',     true,  'qwen/qwen3-embedding-8b',    ARRAY['deepinfra','nebius','siliconflow'],   NULL, NULL, 1024);

ALTER TABLE "AiPolicy" DROP COLUMN "useCases", DROP COLUMN "modelAllowlist", DROP COLUMN "providerAllowlist", DROP COLUMN "defaultModel";

-- Việc của worker (OCR, embedding) không gắn với người dùng.
ALTER TABLE "AiRun" ALTER COLUMN "userId" DROP NOT NULL;

-- Đổi model thì chỉ vector cùng model mới được dùng; worker lập chỉ mục lại phần còn lại.
ALTER TABLE "KnowledgeChunk" ADD COLUMN "embedding" vector(1024), ADD COLUMN "embeddingModel" TEXT;
CREATE INDEX knowledge_chunk_embedding ON "KnowledgeChunk" USING hnsw ("embedding" vector_cosine_ops);

ALTER TABLE "KnowledgeVersion"
  ADD COLUMN "ocrState" TEXT,
  ADD COLUMN "indexAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "indexError" TEXT;

CREATE TABLE "KnowledgeOcrPage" (
  "id"         TEXT PRIMARY KEY,
  "versionId"  TEXT NOT NULL REFERENCES "KnowledgeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "page"       INTEGER NOT NULL,
  "status"     TEXT NOT NULL DEFAULT 'pending',
  "text"       TEXT,
  "attention"  BOOLEAN NOT NULL DEFAULT false,
  "attempts"   INTEGER NOT NULL DEFAULT 0,
  "error"      TEXT,
  "verifiedBy" TEXT,
  "verifiedAt" TIMESTAMP(3),
  UNIQUE ("versionId", "page")
);
CREATE INDEX "KnowledgeOcrPage_status_idx" ON "KnowledgeOcrPage" ("status");

-- Bản nháp do AI sinh luôn phải qua bác sĩ, kể cả khi người sửa bỏ dấu tuyên bố chuyên môn.
ALTER TABLE "ContentItem" ADD COLUMN "aiGenerated" BOOLEAN NOT NULL DEFAULT false;
