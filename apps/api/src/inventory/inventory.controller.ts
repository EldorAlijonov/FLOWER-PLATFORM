import {
  BadRequestException,
  Body,
  Controller,
  Get,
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
import {
  adjustInventorySchema,
  listInventoryMovementsQuerySchema,
  listInventoryQuerySchema,
  zodFieldErrors,
} from './inventory.dto';
import { InventoryService } from './inventory.service';

@Controller('v1/shop/inventory')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  @RequireShopPermissions('inventory.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = listInventoryQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.inventoryService.list(request.user!, parsed.data);
  }

  @Get('movements')
  @RequireShopPermissions('inventory.read')
  movements(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = listInventoryMovementsQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.inventoryService.movements(request.user!, parsed.data);
  }

  @Post('adjust')
  @RequireShopPermissions('inventory.adjust')
  adjust(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = adjustInventorySchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.inventoryService.adjust(request.user!, parsed.data);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
