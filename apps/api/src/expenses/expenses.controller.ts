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
import type { z } from 'zod';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { ShopAuthGuard } from '../auth/shop-auth.guard';
import { TenantInterceptor } from '../common/tenant/tenant.interceptor';
import { RequireShopPermissions } from '../crm-admin/require-shop-permissions.decorator';
import { ShopPermissionsGuard } from '../crm-admin/shop-permissions.guard';
import {
  expenseCreateSchema,
  expenseUpdateSchema,
  listExpensesQuerySchema,
  zodFieldErrors,
} from './expenses.dto';
import { ExpensesService } from './expenses.service';

@Controller('v1/shop/expenses')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get()
  @RequireShopPermissions('expenses.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = listExpensesQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.expensesService.list(request.user!, parsed.data);
  }

  @Post()
  @RequireShopPermissions('expenses.create')
  create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = expenseCreateSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.expensesService.create(request.user!, parsed.data);
  }

  @Patch(':id')
  @RequireShopPermissions('expenses.create')
  update(@Param('id') id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = expenseUpdateSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.expensesService.update(request.user!, id, parsed.data);
  }

  @Post(':id/cancel')
  @RequireShopPermissions('expenses.create')
  cancel(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.expensesService.cancel(request.user!, id);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
