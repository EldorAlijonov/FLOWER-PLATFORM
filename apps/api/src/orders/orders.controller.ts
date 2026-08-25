import {
  BadRequestException,
  Body,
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
import { OrderStatus } from '@prisma/client';
import type { z } from 'zod';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { ShopAuthGuard } from '../auth/shop-auth.guard';
import { TenantInterceptor } from '../common/tenant/tenant.interceptor';
import { RequireShopPermissions } from '../crm-admin/require-shop-permissions.decorator';
import { ShopPermissionsGuard } from '../crm-admin/shop-permissions.guard';
import {
  orderCancelSchema,
  orderCreateSchema,
  orderListQuerySchema,
  orderStatusChangeSchema,
  orderUpdateSchema,
  zodFieldErrors,
} from './orders.dto';
import { OrdersService } from './orders.service';

@Controller('v1/shop/orders')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @RequireShopPermissions('orders.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = orderListQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.ordersService.listOrders(request.user!, parsed.data);
  }

  @Post()
  @RequireShopPermissions('orders.create')
  create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = orderCreateSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.ordersService.createOrder(request.user!, parsed.data);
  }

  @Get(':id')
  @RequireShopPermissions('orders.read')
  get(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.ordersService.getOrder(request.user!, id);
  }

  @Patch(':id')
  @RequireShopPermissions('orders.update')
  update(@Param('id') id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = orderUpdateSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.ordersService.updateOrder(request.user!, id, parsed.data);
  }

  @Post(':id/status')
  @RequireShopPermissions('orders.change_status')
  changeStatus(@Param('id') id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = orderStatusChangeSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.ordersService.changeStatus(request.user!, id, parsed.data.status as OrderStatus);
  }

  @Post(':id/cancel')
  @RequireShopPermissions('orders.cancel')
  cancel(@Param('id') id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = orderCancelSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.ordersService.cancelOrder(request.user!, id, parsed.data);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
