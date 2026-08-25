ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'SECURITY';

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS "service_plans" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "max_branches" INTEGER NOT NULL DEFAULT 1,
  "max_users" INTEGER NOT NULL DEFAULT 3,
  "features" JSONB NOT NULL DEFAULT '[]',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "service_plans_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "service_plans_code_key" ON "service_plans"("code");
CREATE INDEX IF NOT EXISTS "service_plans_is_active_idx" ON "service_plans"("is_active");
CREATE INDEX IF NOT EXISTS "service_plans_created_at_idx" ON "service_plans"("created_at");

INSERT INTO "service_plans" ("id", "code", "name", "description", "max_branches", "max_users", "features")
VALUES
  (gen_random_uuid()::text, 'START', 'START', 'Yangi yoki kichik do''konlar uchun asosiy boshqaruv paketi.', 1, 3, '["Asosiy CRM","Do''kon boshqaruvi","Standart yordam"]'),
  (gen_random_uuid()::text, 'BUSINESS', 'BUSINESS', 'O''sayotgan do''konlar uchun kengaytirilgan boshqaruv paketi.', 3, 10, '["Kengaytirilgan hisobot","Jamoa boshqaruvi","Audit nazorati"]'),
  (gen_random_uuid()::text, 'PRO', 'PRO', 'Katta jamoa va tarmoqli do''konlar uchun professional paket.', 10, 50, '["Premium boshqaruv","Ustuvor yordam","Keng limitlar"]')
ON CONFLICT ("code") DO NOTHING;

CREATE TABLE IF NOT EXISTS "shop_subscriptions" (
  "id" TEXT NOT NULL,
  "shop_id" TEXT NOT NULL,
  "plan_id" TEXT,
  "plan_code" TEXT NOT NULL,
  "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
  "start_date" TIMESTAMP(3),
  "end_date" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shop_subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shop_subscriptions_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "shop_subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "service_plans"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "shop_subscriptions_shop_id_idx" ON "shop_subscriptions"("shop_id");
CREATE INDEX IF NOT EXISTS "shop_subscriptions_plan_code_idx" ON "shop_subscriptions"("plan_code");
CREATE INDEX IF NOT EXISTS "shop_subscriptions_status_idx" ON "shop_subscriptions"("status");
CREATE INDEX IF NOT EXISTS "shop_subscriptions_end_date_idx" ON "shop_subscriptions"("end_date");
CREATE INDEX IF NOT EXISTS "shop_subscriptions_created_at_idx" ON "shop_subscriptions"("created_at");

INSERT INTO "shop_subscriptions" (
  "id",
  "shop_id",
  "plan_id",
  "plan_code",
  "status",
  "start_date",
  "end_date"
)
SELECT
  gen_random_uuid()::text,
  s."id",
  p."id",
  s."plan"::text,
  s."subscription_status",
  s."subscription_start_at",
  s."subscription_end_at"
FROM "shops" s
LEFT JOIN "service_plans" p ON p."code" = s."plan"::text
WHERE NOT EXISTS (
  SELECT 1 FROM "shop_subscriptions" ss WHERE ss."shop_id" = s."id"
);
