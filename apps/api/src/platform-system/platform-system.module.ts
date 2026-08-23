import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../database/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PlatformSystemController } from './platform-system.controller';
import { PlatformSystemService } from './platform-system.service';

@Module({
  imports: [AuthModule, PrismaModule, NotificationsModule],
  controllers: [PlatformSystemController],
  providers: [PlatformSystemService],
})
export class PlatformSystemModule {}
