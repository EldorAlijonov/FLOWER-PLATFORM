import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CrmAdminController } from './crm-admin.controller';
import { CrmAdminService } from './crm-admin.service';
import { ShopPermissionsGuard } from './shop-permissions.guard';

@Module({
  imports: [AuthModule],
  controllers: [CrmAdminController],
  providers: [CrmAdminService, ShopPermissionsGuard],
})
export class CrmAdminModule {}
