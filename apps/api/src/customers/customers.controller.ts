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
  customerCreateSchema,
  customerListQuerySchema,
  customerUpdateSchema,
  zodFieldErrors,
} from './customers.dto';
import { CustomersService } from './customers.service';

@Controller('v1/shop/customers')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  @RequireShopPermissions('customers.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = customerListQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.customersService.listCustomers(request.user!, parsed.data);
  }

  @Post()
  @RequireShopPermissions('customers.create')
  create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = customerCreateSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.customersService.createCustomer(request.user!, parsed.data);
  }

  @Get(':id')
  @RequireShopPermissions('customers.read')
  get(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.customersService.getCustomer(request.user!, id);
  }

  @Patch(':id')
  @RequireShopPermissions('customers.update')
  update(@Param('id') id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = customerUpdateSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.customersService.updateCustomer(request.user!, id, parsed.data);
  }

  @Post(':id/archive')
  @RequireShopPermissions('customers.archive')
  archive(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.customersService.archiveCustomer(request.user!, id);
  }

  @Post(':id/restore')
  @RequireShopPermissions('customers.archive')
  restore(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.customersService.restoreCustomer(request.user!, id);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
