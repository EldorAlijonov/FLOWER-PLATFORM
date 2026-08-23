import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { CrmAdminModule } from './crm-admin/crm-admin.module';
import { PrismaModule } from './database/prisma.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PlatformSecurityModule } from './platform-security/platform-security.module';
import { PlatformShopsModule } from './platform-shops/platform-shops.module';
import { PlatformSystemModule } from './platform-system/platform-system.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    AuthModule,
    CrmAdminModule,
    NotificationsModule,
    PlatformSecurityModule,
    PlatformShopsModule,
    PlatformSystemModule,
    PrismaModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
