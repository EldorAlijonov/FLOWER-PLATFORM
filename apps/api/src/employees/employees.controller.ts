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
  createEmployeeSchema,
  listEmployeesQuerySchema,
  updateEmployeeSchema,
  zodFieldErrors,
} from './employees.dto';
import { EmployeesService } from './employees.service';

@Controller('v1/shop/employees')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Get()
  @RequireShopPermissions('employees.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = listEmployeesQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.employeesService.list(request.user!, parsed.data);
  }

  @Post()
  @RequireShopPermissions('employees.manage')
  create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = createEmployeeSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.employeesService.create(request.user!, parsed.data);
  }

  @Patch(':id')
  @RequireShopPermissions('employees.manage')
  update(@Param('id') id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = updateEmployeeSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.employeesService.update(request.user!, id, parsed.data);
  }

  @Post(':id/reset-password')
  @RequireShopPermissions('employees.manage')
  resetPassword(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.employeesService.resetPassword(request.user!, id);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
