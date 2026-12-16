-- Mỗi hội thoại kịch bản chỉ có một bản lưu; mỗi lần lưu hoặc sửa thêm một phiên bản để xem lại.
ALTER TABLE "ContentItem" ADD COLUMN "conversationId" TEXT;

-- Bản lưu cũ chưa ghi hội thoại: nối bản mới nhất của mỗi hội thoại theo đúng nội dung đã đồng ý. Bản cũ hơn giữ nguyên.
UPDATE "ContentItem" c SET "conversationId" = l."conversationId"
FROM (
  SELECT DISTINCT ON (m."conversationId") m."conversationId", i."id"
  FROM "AiMessage" m
  JOIN "AiConversation" v ON v."id" = m."conversationId" AND v."kind" = 'script'
  JOIN "ContentItem" i ON i."body" = m."content" AND i."createdBy" = v."userId" AND i."aiGenerated"
  WHERE m."feedback" = 'accepted'
  ORDER BY m."conversationId", i."createdAt" DESC
) l
WHERE c."id" = l."id";

CREATE UNIQUE INDEX "ContentItem_conversationId_key" ON "ContentItem"("conversationId");
ALTER TABLE "ContentItem" ADD CONSTRAINT "ContentItem_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AiConversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ContentVersion" (
  "id" TEXT NOT NULL,
  "contentId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "body" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContentVersion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ContentVersion_contentId_version_key" ON "ContentVersion"("contentId", "version");
ALTER TABLE "ContentVersion" ADD CONSTRAINT "ContentVersion_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "ContentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Nội dung hiện tại là phiên bản đầu tiên có trong lịch sử; các bản trước đó chưa từng được lưu lại.
INSERT INTO "ContentVersion" ("id", "contentId", "version", "body", "source", "createdBy", "createdAt")
SELECT gen_random_uuid()::text, "id", "version", "body", CASE WHEN "aiGenerated" AND "version" = 1 THEN 'ai' ELSE 'edit' END, "createdBy", "updatedAt"
FROM "ContentItem";
