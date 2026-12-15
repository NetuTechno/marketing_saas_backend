-- Drop the old global unique constraint/index on (orderId, sku) safely without modifying or deleting any existing rows
ALTER TABLE "Order" DROP CONSTRAINT IF EXISTS "Order_orderId_sku_key";
DROP INDEX IF EXISTS "Order_orderId_sku_key";

-- Create per-user unique index so each user can independently store their own orders
CREATE UNIQUE INDEX IF NOT EXISTS "Order_userId_orderId_sku_key" ON "Order"("userId", "orderId", "sku");
