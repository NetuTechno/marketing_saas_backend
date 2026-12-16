-- AlterTable (safe & idempotent, zero data loss)
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "asin" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Order_asin_idx" ON "Order"("asin");
