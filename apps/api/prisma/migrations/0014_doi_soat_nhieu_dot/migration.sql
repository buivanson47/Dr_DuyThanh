-- Một ngày có thể đối soát nhiều đợt: phiếu thu sau đợt đầu vẫn đối soát được.
DROP INDEX "Reconciliation_businessDay_cashierId_key";
CREATE INDEX "Reconciliation_businessDay_cashierId_idx" ON "Reconciliation"("businessDay", "cashierId");
