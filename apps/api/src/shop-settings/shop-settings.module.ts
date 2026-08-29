import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../database/prisma.module';
import { ShopSettingsController } from './shop-settings.controller';
import { ShopSettingsService } from './shop-settings.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [ShopSettingsController],
  providers: [ShopSettingsService],
})
export class ShopSettingsModule {}
