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
  listProductCategoriesQuerySchema,
  productCategoryCreateSchema,
  productCategoryUpdateSchema,
  productCreateSchema,
  productListQuerySchema,
  productUpdateSchema,
  zodFieldErrors,
} from './products.dto';
import { ProductsService } from './products.service';

@Controller('v1/shop/product-categories')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class ProductCategoriesController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @RequireShopPermissions('products.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = listProductCategoriesQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.productsService.listCategories(request.user!, parsed.data);
  }

  @Post()
  @RequireShopPermissions('products.create')
  create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = productCategoryCreateSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.productsService.createCategory(request.user!, parsed.data);
  }

  @Patch(':id')
  @RequireShopPermissions('products.update')
  update(@Param('id') id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = productCategoryUpdateSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.productsService.updateCategory(request.user!, id, parsed.data);
  }

  @Post(':id/archive')
  @RequireShopPermissions('products.archive')
  archive(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.productsService.archiveCategory(request.user!, id);
  }
}

@Controller('v1/shop/products')
@UseGuards(ShopAuthGuard, ShopPermissionsGuard)
@UseInterceptors(TenantInterceptor)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @RequireShopPermissions('products.read')
  list(@Query() query: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = productListQuerySchema.safeParse(query);
    if (!parsed.success) throwValidation(parsed.error);
    return this.productsService.listProducts(request.user!, parsed.data);
  }

  @Post()
  @RequireShopPermissions('products.create')
  create(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = productCreateSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.productsService.createProduct(request.user!, parsed.data);
  }

  @Get(':id')
  @RequireShopPermissions('products.read')
  get(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.productsService.getProduct(request.user!, id);
  }

  @Patch(':id')
  @RequireShopPermissions('products.update')
  update(@Param('id') id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = productUpdateSchema.safeParse(body);
    if (!parsed.success) throwValidation(parsed.error);
    return this.productsService.updateProduct(request.user!, id, parsed.data);
  }

  @Post(':id/archive')
  @RequireShopPermissions('products.archive')
  archive(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.productsService.archiveProduct(request.user!, id);
  }

  @Post(':id/restore')
  @RequireShopPermissions('products.archive')
  restore(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.productsService.restoreProduct(request.user!, id);
  }
}

function throwValidation(error: z.ZodError): never {
  throw new BadRequestException({
    message: "Ma'lumotlarni tekshiring.",
    errors: zodFieldErrors(error),
  });
}
