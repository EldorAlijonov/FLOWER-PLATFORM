import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { CrmAdminModule } from './crm-admin/crm-admin.module';
import { CustomersModule } from './customers/customers.module';
import { PrismaModule } from './database/prisma.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrdersModule } from './orders/orders.module';
import { PlatformSecurityModule } from './platform-security/platform-security.module';
import { PlatformShopsModule } from './platform-shops/platform-shops.module';
import { PlatformSystemModule } from './platform-system/platform-system.module';
import { ProductsModule } from './products/products.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    AuthModule,
    CrmAdminModule,
    CustomersModule,
    NotificationsModule,
    OrdersModule,
    PlatformSecurityModule,
    PlatformShopsModule,
    PlatformSystemModule,
    ProductsModule,
    PrismaModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
