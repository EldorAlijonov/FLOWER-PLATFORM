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
import { createPaymentSchema, listPaymentsQuerySchema, zodFieldErrors } from './payments.dto';
import { PaymentsService } from './payments.service';

@Controller('v1/shop/payments')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @RequireShopPermissions('payments.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = listPaymentsQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.paymentsService.list(request.user!, parsed.data);
  }

  @Post()
  @RequireShopPermissions('payments.create')
  create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = createPaymentSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.paymentsService.create(request.user!, parsed.data);
  }

  @Get(':id')
  @RequireShopPermissions('payments.read')
  get(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.paymentsService.get(request.user!, id);
  }

  @Post(':id/cancel')
  @RequireShopPermissions('payments.create')
  cancel(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.paymentsService.cancel(request.user!, id);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
