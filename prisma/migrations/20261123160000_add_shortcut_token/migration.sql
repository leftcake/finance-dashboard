ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "shortcutToken" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "User_shortcutToken_key" ON "User"("shortcutToken");
