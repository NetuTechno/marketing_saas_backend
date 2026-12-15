-- Preserve every existing order and backfill its upload date from its creation time.
-- New rows receive the database insertion time as a timezone-aware instant.
ALTER TABLE "Order"
ADD COLUMN "uploadDate" TIMESTAMPTZ(3);

UPDATE "Order"
SET "uploadDate" = "createdAt" AT TIME ZONE 'UTC'
WHERE "uploadDate" IS NULL;

ALTER TABLE "Order"
ALTER COLUMN "uploadDate" SET DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "uploadDate" SET NOT NULL;
