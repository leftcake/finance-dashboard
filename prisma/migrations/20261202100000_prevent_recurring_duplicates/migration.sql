ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "recurringMonth" TEXT;

UPDATE "Transaction"
SET "recurringMonth" = TO_CHAR("date", 'YYYY-MM')
WHERE "recurringExpenseId" IS NOT NULL
  AND "recurringMonth" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "Transaction_recurringExpenseId_recurringMonth_key"
ON "Transaction"("recurringExpenseId", "recurringMonth");
