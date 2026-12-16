-- AlterTable (safe & idempotent, zero data loss)
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "batchId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Order_batchId_idx" ON "Order"("batchId");
