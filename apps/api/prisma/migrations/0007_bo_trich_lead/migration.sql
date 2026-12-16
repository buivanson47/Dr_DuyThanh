-- Bỏ tính năng trích xuất lead. Lịch sử AiRun giữ nguyên để chi phí tháng vẫn đúng.
DELETE FROM "AiFeature" WHERE "useCase" = 'lead_extract';
