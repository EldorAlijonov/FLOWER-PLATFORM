ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'DELIVERED';

DO $$ BEGIN
  CREATE TYPE "SaleStatus" AS ENUM ('COMPLETED', 'CANCELLED', 'REFUNDED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'CARD', 'TRANSFER', 'ONLINE', 'OTHER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentStatus" AS ENUM ('COMPLETED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "DebtStatus" AS ENUM ('OPEN', 'PARTIALLY_PAID', 'PAID', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "InventoryMovementType" AS ENUM (
    'PURCHASE',
    'SALE',
    'RETURN',
    'ADJUSTMENT',
    'WASTE',
    'RESERVATION',
    'RESERVATION_RELEASE'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ExpenseStatus" AS ENUM ('ACTIVE', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ShopNotificationEvent" AS ENUM (
    'NEW_ORDER',
    'ORDER_DUE',
    'ORDER_READY',
    'LOW_STOCK',
    'DEBT_DUE',
    'PAYMENT_RECEIVED',
    'SECURITY',
    'SYSTEM'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "OrderSource" AS ENUM ('CRM', 'POS', 'PHONE', 'TELEGRAM', 'OTHER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "OrderPaymentStatus" AS ENUM ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'REFUNDED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "shops"
ADD COLUMN IF NOT EXISTS "address" TEXT,
ADD COLUMN IF NOT EXISTS "logo_url" TEXT,
ADD COLUMN IF NOT EXISTS "working_hours" JSONB;

ALTER TABLE "products"
ADD COLUMN IF NOT EXISTS "track_stock" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "show_in_telegram_shop" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "orders"
ADD COLUMN IF NOT EXISTS "source" "OrderSource" NOT NULL DEFAULT 'CRM',
ADD COLUMN IF NOT EXISTS "payment_status" "OrderPaymentStatus" NOT NULL DEFAULT 'UNPAID',
ADD COLUMN IF NOT EXISTS "delivery_fee" DECIMAL(14, 2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "orders_shop_id_source_idx" ON "orders"("shop_id", "source");
CREATE INDEX IF NOT EXISTS "orders_shop_id_payment_status_idx" ON "orders"("shop_id", "payment_status");

CREATE TABLE IF NOT EXISTS "sales" (
  "id" TEXT NOT NULL,
  "shop_id" TEXT NOT NULL,
  "customer_id" TEXT,
  "user_id" TEXT NOT NULL,
  "status" "SaleStatus" NOT NULL DEFAULT 'COMPLETED',
  "subtotal" DECIMAL(14, 2) NOT NULL,
  "discount" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "total" DECIMAL(14, 2) NOT NULL,
  "paid_amount" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "debt_amount" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "payment_method" "PaymentMethod" NOT NULL DEFAULT 'CASH',
  "note" TEXT,
  "cancelled_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sales_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sales_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "sales_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "sales_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "sales_shop_id_idx" ON "sales"("shop_id");
CREATE INDEX IF NOT EXISTS "sales_shop_id_created_at_idx" ON "sales"("shop_id", "created_at");
CREATE INDEX IF NOT EXISTS "sales_shop_id_status_idx" ON "sales"("shop_id", "status");
CREATE INDEX IF NOT EXISTS "sales_shop_id_customer_id_idx" ON "sales"("shop_id", "customer_id");
CREATE INDEX IF NOT EXISTS "sales_user_id_idx" ON "sales"("user_id");

CREATE TABLE IF NOT EXISTS "sale_items" (
  "id" TEXT NOT NULL,
  "sale_id" TEXT NOT NULL,
  "product_id" TEXT,
  "product_name_snapshot" TEXT NOT NULL,
  "quantity" DECIMAL(12, 3) NOT NULL,
  "unit_price" DECIMAL(14, 2) NOT NULL,
  "cost_price_snapshot" DECIMAL(14, 2),
  "line_total" DECIMAL(14, 2) NOT NULL,
  CONSTRAINT "sale_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "sale_items_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "sale_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "sale_items_sale_id_idx" ON "sale_items"("sale_id");
CREATE INDEX IF NOT EXISTS "sale_items_product_id_idx" ON "sale_items"("product_id");

CREATE TABLE IF NOT EXISTS "debts" (
  "id" TEXT NOT NULL,
  "shop_id" TEXT NOT NULL,
  "customer_id" TEXT NOT NULL,
  "sale_id" TEXT,
  "order_id" TEXT,
  "original_amount" DECIMAL(14, 2) NOT NULL,
  "remaining_amount" DECIMAL(14, 2) NOT NULL,
  "status" "DebtStatus" NOT NULL DEFAULT 'OPEN',
  "due_date" TIMESTAMP(3),
  "note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "debts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "debts_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "debts_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "debts_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "debts_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "debts_shop_id_idx" ON "debts"("shop_id");
CREATE INDEX IF NOT EXISTS "debts_shop_id_status_idx" ON "debts"("shop_id", "status");
CREATE INDEX IF NOT EXISTS "debts_shop_id_customer_id_idx" ON "debts"("shop_id", "customer_id");
CREATE INDEX IF NOT EXISTS "debts_shop_id_due_date_idx" ON "debts"("shop_id", "due_date");
CREATE INDEX IF NOT EXISTS "debts_sale_id_idx" ON "debts"("sale_id");
CREATE INDEX IF NOT EXISTS "debts_order_id_idx" ON "debts"("order_id");

CREATE TABLE IF NOT EXISTS "payments" (
  "id" TEXT NOT NULL,
  "shop_id" TEXT NOT NULL,
  "customer_id" TEXT,
  "order_id" TEXT,
  "sale_id" TEXT,
  "debt_id" TEXT,
  "amount" DECIMAL(14, 2) NOT NULL,
  "method" "PaymentMethod" NOT NULL DEFAULT 'CASH',
  "status" "PaymentStatus" NOT NULL DEFAULT 'COMPLETED',
  "reference" TEXT,
  "created_by_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payments_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payments_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payments_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payments_debt_id_fkey" FOREIGN KEY ("debt_id") REFERENCES "debts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "payments_shop_id_idx" ON "payments"("shop_id");
CREATE INDEX IF NOT EXISTS "payments_shop_id_created_at_idx" ON "payments"("shop_id", "created_at");
CREATE INDEX IF NOT EXISTS "payments_shop_id_status_idx" ON "payments"("shop_id", "status");
CREATE INDEX IF NOT EXISTS "payments_shop_id_customer_id_idx" ON "payments"("shop_id", "customer_id");
CREATE INDEX IF NOT EXISTS "payments_order_id_idx" ON "payments"("order_id");
CREATE INDEX IF NOT EXISTS "payments_sale_id_idx" ON "payments"("sale_id");
CREATE INDEX IF NOT EXISTS "payments_debt_id_idx" ON "payments"("debt_id");

CREATE TABLE IF NOT EXISTS "inventory_balances" (
  "id" TEXT NOT NULL,
  "shop_id" TEXT NOT NULL,
  "product_id" TEXT NOT NULL,
  "quantity_on_hand" DECIMAL(14, 3) NOT NULL DEFAULT 0,
  "quantity_reserved" DECIMAL(14, 3) NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_balances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_balances_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_balances_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "inventory_balances_product_id_key" ON "inventory_balances"("product_id");
CREATE INDEX IF NOT EXISTS "inventory_balances_shop_id_idx" ON "inventory_balances"("shop_id");
CREATE INDEX IF NOT EXISTS "inventory_balances_shop_id_product_id_idx" ON "inventory_balances"("shop_id", "product_id");

CREATE TABLE IF NOT EXISTS "inventory_movements" (
  "id" TEXT NOT NULL,
  "shop_id" TEXT NOT NULL,
  "product_id" TEXT NOT NULL,
  "type" "InventoryMovementType" NOT NULL,
  "quantity" DECIMAL(14, 3) NOT NULL,
  "reason" TEXT,
  "reference_type" TEXT,
  "reference_id" TEXT,
  "created_by_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "inventory_movements_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "inventory_movements_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "inventory_movements_shop_id_idx" ON "inventory_movements"("shop_id");
CREATE INDEX IF NOT EXISTS "inventory_movements_shop_id_product_id_idx" ON "inventory_movements"("shop_id", "product_id");
CREATE INDEX IF NOT EXISTS "inventory_movements_shop_id_type_idx" ON "inventory_movements"("shop_id", "type");
CREATE INDEX IF NOT EXISTS "inventory_movements_shop_id_created_at_idx" ON "inventory_movements"("shop_id", "created_at");
CREATE INDEX IF NOT EXISTS "inventory_movements_reference_type_reference_id_idx" ON "inventory_movements"("reference_type", "reference_id");

CREATE TABLE IF NOT EXISTS "expenses" (
  "id" TEXT NOT NULL,
  "shop_id" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "amount" DECIMAL(14, 2) NOT NULL,
  "description" TEXT,
  "payment_method" "PaymentMethod" NOT NULL DEFAULT 'CASH',
  "status" "ExpenseStatus" NOT NULL DEFAULT 'ACTIVE',
  "expense_date" TIMESTAMP(3) NOT NULL,
  "created_by_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "expenses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "expenses_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "expenses_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "expenses_shop_id_idx" ON "expenses"("shop_id");
CREATE INDEX IF NOT EXISTS "expenses_shop_id_category_idx" ON "expenses"("shop_id", "category");
CREATE INDEX IF NOT EXISTS "expenses_shop_id_status_idx" ON "expenses"("shop_id", "status");
CREATE INDEX IF NOT EXISTS "expenses_shop_id_expense_date_idx" ON "expenses"("shop_id", "expense_date");

CREATE TABLE IF NOT EXISTS "shop_notifications" (
  "id" TEXT NOT NULL,
  "shop_id" TEXT NOT NULL,
  "user_id" TEXT,
  "event" "ShopNotificationEvent" NOT NULL,
  "type" "NotificationType" NOT NULL DEFAULT 'INFO',
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "is_read" BOOLEAN NOT NULL DEFAULT false,
  "is_archived" BOOLEAN NOT NULL DEFAULT false,
  "metadata" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "read_at" TIMESTAMP(3),
  CONSTRAINT "shop_notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "shop_notifications_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "shop_notifications_shop_id_idx" ON "shop_notifications"("shop_id");
CREATE INDEX IF NOT EXISTS "shop_notifications_shop_id_is_read_idx" ON "shop_notifications"("shop_id", "is_read");
CREATE INDEX IF NOT EXISTS "shop_notifications_shop_id_is_archived_idx" ON "shop_notifications"("shop_id", "is_archived");
CREATE INDEX IF NOT EXISTS "shop_notifications_shop_id_event_idx" ON "shop_notifications"("shop_id", "event");
CREATE INDEX IF NOT EXISTS "shop_notifications_shop_id_created_at_idx" ON "shop_notifications"("shop_id", "created_at");
