import { Controller, Get, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { ShopAuthGuard } from '../auth/shop-auth.guard';
import { TenantInterceptor } from '../common/tenant/tenant.interceptor';
import { CrmAdminService } from './crm-admin.service';
import { RequireShopPermissions } from './require-shop-permissions.decorator';
import { ShopPermissionsGuard } from './shop-permissions.guard';

@Controller('v1/crm')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class CrmAdminController {
  constructor(private readonly crmAdminService: CrmAdminService) {}

  @Get('context')
  getContext(@Req() request: AuthenticatedRequest) {
    return this.crmAdminService.getContext(request.user!);
  }

  @Get('dashboard')
  @RequireShopPermissions('reports.read')
  getDashboard(@Req() request: AuthenticatedRequest) {
    return this.crmAdminService.getDashboard(request.user!);
  }

  @Get('notifications')
  getNotifications(@Req() request: AuthenticatedRequest) {
    return this.crmAdminService.listNotifications(request.user!);
  }

  @Get('notifications/unread-count')
  getUnreadCount(@Req() request: AuthenticatedRequest) {
    return this.crmAdminService.getUnreadNotificationCount(request.user!);
  }
}
