import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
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
import { createSaleSchema, listSalesQuerySchema, zodFieldErrors } from './sales.dto';
import { SalesService } from './sales.service';

@Controller('v1/shop/sales')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  @Get()
  @RequireShopPermissions('sales.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = listSalesQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.salesService.list(request.user!, parsed.data);
  }

  @Post()
  @RequireShopPermissions('sales.create')
  create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = createSaleSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.salesService.create(request.user!, parsed.data);
  }

  @Get(':id')
  @RequireShopPermissions('sales.read')
  get(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.salesService.get(request.user!, id);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
