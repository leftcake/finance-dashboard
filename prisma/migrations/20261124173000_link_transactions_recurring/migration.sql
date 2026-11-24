ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "recurringExpenseId" TEXT;
CREATE INDEX IF NOT EXISTS "Transaction_recurringExpenseId_idx" ON "Transaction"("recurringExpenseId");
DO $$ BEGIN
  ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_recurringExpenseId_fkey"
    FOREIGN KEY ("recurringExpenseId") REFERENCES "RecurringExpense"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

UPDATE "Transaction" t
SET "recurringExpenseId" = r."id"
FROM "RecurringExpense" r
WHERE t."userId" = r."userId"
  AND t."category" = 'expense'
  AND r."category" = 'expense'
  AND LOWER(TRIM(t."description")) = LOWER(TRIM(r."name"))
  AND t."recurringExpenseId" IS NULL;
