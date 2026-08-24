CREATE TYPE "CustomerStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "secondary_phone" TEXT,
    "address" TEXT,
    "note" TEXT,
    "birthday" TIMESTAMP(3),
    "status" "CustomerStatus" NOT NULL DEFAULT 'ACTIVE',
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "customers_shop_id_phone_key" ON "customers"("shop_id", "phone");
CREATE INDEX "customers_shop_id_idx" ON "customers"("shop_id");
CREATE INDEX "customers_shop_id_status_idx" ON "customers"("shop_id", "status");
CREATE INDEX "customers_shop_id_created_at_idx" ON "customers"("shop_id", "created_at");
CREATE INDEX "customers_shop_id_phone_idx" ON "customers"("shop_id", "phone");

ALTER TABLE "customers" ADD CONSTRAINT "customers_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
