-- Đo 08/11/2026: Nebius trung vị 4,2 giây mỗi câu hỏi, DeepInfra 2,4 giây. Cùng model nên vector cũ vẫn dùng được.
UPDATE "AiFeature" SET "providers" = ARRAY['deepinfra'] WHERE "useCase" = 'embedding';
