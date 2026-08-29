import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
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
import { updateShopSettingsSchema, zodFieldErrors } from './shop-settings.dto';
import { ShopSettingsService } from './shop-settings.service';

@Controller('v1/shop/settings')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class ShopSettingsController {
  constructor(private readonly settingsService: ShopSettingsService) {}

  @Get()
  @RequireShopPermissions('settings.manage')
  get(@Req() request: AuthenticatedRequest) {
    return this.settingsService.get(request.user!);
  }

  @Patch()
  @RequireShopPermissions('settings.manage')
  update(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = updateShopSettingsSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.settingsService.update(request.user!, parsed.data);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
