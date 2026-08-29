import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { CrmAdminModule } from './crm-admin/crm-admin.module';
import { CustomersModule } from './customers/customers.module';
import { PrismaModule } from './database/prisma.module';
import { DebtsModule } from './debts/debts.module';
import { EmployeesModule } from './employees/employees.module';
import { ExpensesModule } from './expenses/expenses.module';
import { InventoryModule } from './inventory/inventory.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { PlatformSecurityModule } from './platform-security/platform-security.module';
import { PlatformShopsModule } from './platform-shops/platform-shops.module';
import { PlatformSystemModule } from './platform-system/platform-system.module';
import { ProductsModule } from './products/products.module';
import { ReportsModule } from './reports/reports.module';
import { SalesModule } from './sales/sales.module';
import { ShopNotificationsModule } from './shop-notifications/shop-notifications.module';
import { ShopSettingsModule } from './shop-settings/shop-settings.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    AuthModule,
    CrmAdminModule,
    CustomersModule,
    DebtsModule,
    EmployeesModule,
    ExpensesModule,
    InventoryModule,
    NotificationsModule,
    OrdersModule,
    PaymentsModule,
    PlatformSecurityModule,
    PlatformShopsModule,
    PlatformSystemModule,
    ProductsModule,
    ReportsModule,
    SalesModule,
    ShopNotificationsModule,
    ShopSettingsModule,
    PrismaModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
