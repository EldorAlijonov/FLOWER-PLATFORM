import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { z } from 'zod';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { ShopAuthGuard } from '../auth/shop-auth.guard';
import { TenantInterceptor } from '../common/tenant/tenant.interceptor';
import { RequireShopPermissions } from '../crm-admin/require-shop-permissions.decorator';
import { ShopPermissionsGuard } from '../crm-admin/shop-permissions.guard';
import { listShopNotificationsQuerySchema, zodFieldErrors } from './shop-notifications.dto';
import { ShopNotificationsService } from './shop-notifications.service';

@Controller('v1/shop/notifications')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class ShopNotificationsController {
  constructor(private readonly notificationsService: ShopNotificationsService) {}

  @Get()
  @RequireShopPermissions('notifications.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = listShopNotificationsQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.notificationsService.list(request.user!, parsed.data);
  }

  @Get('unread-count')
  @RequireShopPermissions('notifications.read')
  unreadCount(@Req() request: AuthenticatedRequest) {
    return this.notificationsService.unreadCount(request.user!);
  }

  @Patch(':id/read')
  @RequireShopPermissions('notifications.read')
  markRead(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.notificationsService.markRead(request.user!, id);
  }

  @Patch(':id/archive')
  @RequireShopPermissions('notifications.manage')
  archive(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.notificationsService.archive(request.user!, id);
  }

  @Post('mark-all-read')
  @RequireShopPermissions('notifications.read')
  markAllRead(@Req() request: AuthenticatedRequest) {
    return this.notificationsService.markAllRead(request.user!);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
