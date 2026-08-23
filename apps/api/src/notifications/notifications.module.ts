import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../database/prisma.module';
import { InMemoryNotificationRealtimePublisher } from './notification-realtime.publisher';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [NotificationsController],
  providers: [InMemoryNotificationRealtimePublisher, NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
