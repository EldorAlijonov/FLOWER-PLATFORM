import {
  BadRequestException,
  Controller,
  Get,
  Param,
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
import { listDebtsQuerySchema, zodFieldErrors } from './debts.dto';
import { DebtsService } from './debts.service';

@Controller('v1/shop/debts')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class DebtsController {
  constructor(private readonly debtsService: DebtsService) {}

  @Get()
  @RequireShopPermissions('debts.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = listDebtsQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.debtsService.list(request.user!, parsed.data);
  }

  @Get(':id')
  @RequireShopPermissions('debts.read')
  get(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.debtsService.get(request.user!, id);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
