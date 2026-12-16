-- Luồng cơ hội còn 4 bước: Mới, Đang tư vấn, Chốt, Mất. Giá trị enum cũ giữ lại cho lịch sử OpportunityEvent.
UPDATE "Opportunity" SET "status" = 'consulting', "version" = "version" + 1
WHERE "status" IN ('contacting', 'appointment_scheduled', 'attended', 'on_hold');
