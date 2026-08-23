CREATE TYPE "NotificationType" AS ENUM ('INFO', 'SUCCESS', 'WARNING', 'ERROR');

CREATE TYPE "NotificationCategory" AS ENUM ('SHOP', 'SUBSCRIPTION', 'SECURITY', 'SYSTEM', 'USER', 'PAYMENT');

CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "platform_user_id" TEXT NOT NULL,
    "shop_id" TEXT,
    "type" "NotificationType" NOT NULL,
    "category" "NotificationCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "action_url" TEXT,
    "action_label" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "is_important" BOOLEAN NOT NULL DEFAULT false,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "event_key" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMP(3),
    "archived_at" TIMESTAMP(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notification_preferences" (
    "id" TEXT NOT NULL,
    "platform_user_id" TEXT NOT NULL,
    "category" "NotificationCategory" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notifications_event_key_key" ON "notifications"("event_key");
CREATE INDEX "notifications_platform_user_id_idx" ON "notifications"("platform_user_id");
CREATE INDEX "notifications_platform_user_id_is_read_idx" ON "notifications"("platform_user_id", "is_read");
CREATE INDEX "notifications_platform_user_id_is_archived_idx" ON "notifications"("platform_user_id", "is_archived");
CREATE INDEX "notifications_platform_user_id_created_at_idx" ON "notifications"("platform_user_id", "created_at");
CREATE INDEX "notifications_platform_user_id_category_idx" ON "notifications"("platform_user_id", "category");
CREATE INDEX "notifications_platform_user_id_type_idx" ON "notifications"("platform_user_id", "type");
CREATE INDEX "notifications_shop_id_idx" ON "notifications"("shop_id");
CREATE UNIQUE INDEX "notification_preferences_platform_user_id_category_key" ON "notification_preferences"("platform_user_id", "category");
CREATE INDEX "notification_preferences_platform_user_id_idx" ON "notification_preferences"("platform_user_id");

ALTER TABLE "notifications" ADD CONSTRAINT "notifications_platform_user_id_fkey" FOREIGN KEY ("platform_user_id") REFERENCES "platform_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_platform_user_id_fkey" FOREIGN KEY ("platform_user_id") REFERENCES "platform_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
