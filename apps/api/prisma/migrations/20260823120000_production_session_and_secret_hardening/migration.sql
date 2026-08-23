UPDATE "users" SET "temporary_password" = NULL WHERE "temporary_password" IS NOT NULL;

ALTER TABLE "users" DROP COLUMN IF EXISTS "temporary_password";

ALTER TABLE "auth_sessions" ADD COLUMN "user_agent" TEXT;
ALTER TABLE "auth_sessions" ADD COLUMN "ip_address" TEXT;
ALTER TABLE "auth_sessions" ADD COLUMN "last_seen_at" TIMESTAMP(3);

CREATE INDEX "auth_sessions_status_idx" ON "auth_sessions"("status");
CREATE INDEX "auth_sessions_last_seen_at_idx" ON "auth_sessions"("last_seen_at");
