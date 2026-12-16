-- Chống booking overlap ở database (BR-008, UAT-SYS-01): cùng resource, các interval active không được giao nhau.
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "ResourceBooking"
  ADD CONSTRAINT resource_booking_no_overlap
  EXCLUDE USING gist ("resourceId" WITH =, tstzrange("startsAt" AT TIME ZONE 'UTC', "endsAt" AT TIME ZONE 'UTC', '[)') WITH &&)
  WHERE (active);
ALTER TABLE "ResourceBooking" ADD CONSTRAINT resource_booking_valid CHECK ("endsAt" > "startsAt");
ALTER TABLE "Appointment" ADD CONSTRAINT appointment_valid_interval CHECK ("endsAt" > "startsAt");

-- Audit append-only (BR-035): không UPDATE/DELETE qua nghiệp vụ, kể cả admin.
CREATE OR REPLACE FUNCTION audit_immutable() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'AuditLog is append-only'; END; $$ LANGUAGE plpgsql;
CREATE TRIGGER audit_no_change BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION audit_immutable();

-- Tiền luôn dương; số thu không bị sửa sau khi ghi nhận (BR-019): chỉ được gắn phiên đối soát.
ALTER TABLE "Payment" ADD CONSTRAINT payment_amount_positive CHECK (amount > 0);
ALTER TABLE "RefundRequest" ADD CONSTRAINT refund_amount_positive CHECK (amount > 0);
CREATE OR REPLACE FUNCTION payment_immutable() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'Payment cannot be deleted; use adjustment'; END IF;
  IF OLD.status = 'received' AND (NEW.amount <> OLD.amount OR NEW."contactId" <> OLD."contactId" OR NEW.kind <> OLD.kind OR NEW.status <> OLD.status) THEN
    RAISE EXCEPTION 'Received payment is immutable; use adjustment';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER payment_guard BEFORE UPDATE OR DELETE ON "Payment"
  FOR EACH ROW EXECUTE FUNCTION payment_immutable();

-- Full-text tri thức: 'simple' để giữ tiếng Việt; không bỏ dấu ở lần đầu.
ALTER TABLE "KnowledgeChunk" ADD COLUMN tsv tsvector GENERATED ALWAYS AS (to_tsvector('simple', text)) STORED;
CREATE INDEX knowledge_chunk_tsv ON "KnowledgeChunk" USING gin (tsv);

-- Mỗi lịch chỉ có một đổi lịch đang chờ.
CREATE UNIQUE INDEX change_request_one_pending ON "ChangeRequest" ("appointmentId") WHERE status = 'pending';
