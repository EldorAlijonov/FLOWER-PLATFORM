import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PasswordService } from '../auth/password.service';
import { PrismaModule } from '../database/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import {
  PlatformAuditController,
  PlatformDashboardController,
  PlatformPlansController,
  PlatformShopsController,
} from './platform-shops.controller';
import { PlatformShopsService } from './platform-shops.service';

@Module({
  imports: [AuthModule, PrismaModule, NotificationsModule],
  controllers: [
    PlatformShopsController,
    PlatformDashboardController,
    PlatformAuditController,
    PlatformPlansController,
  ],
  providers: [PlatformShopsService, PasswordService],
})
export class PlatformShopsModule {}
