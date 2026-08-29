import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../database/prisma.module';
import { ShopNotificationsController } from './shop-notifications.controller';
import { ShopNotificationsService } from './shop-notifications.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [ShopNotificationsController],
  providers: [ShopNotificationsService],
})
export class ShopNotificationsModule {}
