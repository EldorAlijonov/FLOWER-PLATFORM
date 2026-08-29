import {
  BadRequestException,
  Controller,
  Get,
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
import { reportRangeQuerySchema, zodFieldErrors } from './reports.dto';
import { ReportsService } from './reports.service';

@Controller('v1/shop/reports')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('summary')
  @RequireShopPermissions('reports.read')
  summary(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = reportRangeQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.reportsService.summary(request.user!, parsed.data);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
