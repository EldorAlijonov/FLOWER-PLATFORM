import {
  ConflictException,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma, ProductStatus } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { AuditService } from '../auth/audit.service';
import { PrismaService } from '../database/prisma.service';
import type {
  ListProductCategoriesQuery,
  ProductCategoryCreateInput,
  ProductCategoryUpdateInput,
  ProductCreateInput,
  ProductListQuery,
  ProductUpdateInput,
} from './products.dto';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listCategories(user: ShopRequestUser, query: ListProductCategoriesQuery) {
    const categories = await this.prisma.productCategory.findMany({
      where: {
        shopId: user.shopId,
        ...(query.includeArchived ? {} : { isActive: true }),
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: this.categorySelect(),
    });

    return { items: categories.map((category) => this.serializeCategory(category)) };
  }

  async createCategory(user: ShopRequestUser, input: ProductCategoryCreateInput) {
    await this.assertUniqueCategoryName(user.shopId, input.name);
    const category = await this.prisma.productCategory.create({
      data: {
        shopId: user.shopId,
        name: input.name,
        description: input.description,
      },
      select: this.categorySelect(),
    });

    await this.audit.record({
      action: 'PRODUCT_CATEGORY_CREATED',
      entity: 'PRODUCT_CATEGORY',
      entityId: category.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: category.name },
    });

    return this.serializeCategory(category);
  }

  async updateCategory(user: ShopRequestUser, id: string, input: ProductCategoryUpdateInput) {
    await this.findCategory(user.shopId, id);

    if (input.name) {
      await this.assertUniqueCategoryName(user.shopId, input.name, id);
    }

    const category = await this.prisma.productCategory.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        isActive: input.isActive,
        archivedAt: input.isActive === true ? null : undefined,
      },
      select: this.categorySelect(),
    });

    await this.audit.record({
      action: 'PRODUCT_CATEGORY_UPDATED',
      entity: 'PRODUCT_CATEGORY',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: category.name },
    });

    return this.serializeCategory(category);
  }

  async archiveCategory(user: ShopRequestUser, id: string) {
    await this.findCategory(user.shopId, id);
    const category = await this.prisma.productCategory.update({
      where: { id },
      data: { isActive: false, archivedAt: new Date() },
      select: this.categorySelect(),
    });

    await this.audit.record({
      action: 'PRODUCT_CATEGORY_ARCHIVED',
      entity: 'PRODUCT_CATEGORY',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: category.name },
    });

    return this.serializeCategory(category);
  }

  async listProducts(user: ShopRequestUser, query: ProductListQuery) {
    const where = this.productWhere(user.shopId, query);
    const [total, items] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy: this.productOrderBy(query),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: this.productSelect(),
      }),
    ]);

    return {
      items: items.map((item) => this.serializeProduct(item)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getProduct(user: ShopRequestUser, id: string) {
    const product = await this.findProduct(user.shopId, id);
    return this.serializeProduct(product);
  }

  async createProduct(user: ShopRequestUser, input: ProductCreateInput) {
    await this.assertActiveCategory(user.shopId, input.categoryId);
    await this.assertUniqueSkuAndBarcode(user.shopId, input);

    const product = await this.prisma.product.create({
      data: this.productData(user.shopId, input),
      select: this.productSelect(),
    });

    await this.audit.record({
      action: 'PRODUCT_CREATED',
      entity: 'PRODUCT',
      entityId: product.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: product.name, sku: product.sku },
    });

    return this.serializeProduct(product);
  }

  async updateProduct(user: ShopRequestUser, id: string, input: ProductUpdateInput) {
    await this.findProduct(user.shopId, id);

    if (input.categoryId) {
      await this.assertActiveCategory(user.shopId, input.categoryId);
    }

    await this.assertUniqueSkuAndBarcode(user.shopId, input, id);
    const product = await this.prisma.product.update({
      where: { id },
      data: this.productUpdateData(input),
      select: this.productSelect(),
    });

    await this.audit.record({
      action: 'PRODUCT_UPDATED',
      entity: 'PRODUCT',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: product.name, sku: product.sku },
    });

    return this.serializeProduct(product);
  }

  async archiveProduct(user: ShopRequestUser, id: string) {
    await this.findProduct(user.shopId, id);
    const product = await this.prisma.product.update({
      where: { id },
      data: { status: ProductStatus.ARCHIVED, archivedAt: new Date() },
      select: this.productSelect(),
    });

    await this.audit.record({
      action: 'PRODUCT_ARCHIVED',
      entity: 'PRODUCT',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: product.name },
    });

    return this.serializeProduct(product);
  }

  async restoreProduct(user: ShopRequestUser, id: string) {
    const existing = await this.findProduct(user.shopId, id);
    await this.assertActiveCategory(user.shopId, existing.categoryId);
    const product = await this.prisma.product.update({
      where: { id },
      data: { status: ProductStatus.ACTIVE, archivedAt: null },
      select: this.productSelect(),
    });

    await this.audit.record({
      action: 'PRODUCT_RESTORED',
      entity: 'PRODUCT',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: product.name },
    });

    return this.serializeProduct(product);
  }

  private async findProduct(shopId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, shopId },
      select: this.productSelect(),
    });

    if (!product) {
      throw new NotFoundException({ message: 'Mahsulot topilmadi.' });
    }

    return product;
  }

  private async findCategory(shopId: string, id: string) {
    const category = await this.prisma.productCategory.findFirst({
      where: { id, shopId },
      select: this.categorySelect(),
    });

    if (!category) {
      throw new NotFoundException({ message: 'Kategoriya topilmadi.' });
    }

    return category;
  }

  private async assertActiveCategory(shopId: string, id: string) {
    const category = await this.prisma.productCategory.findFirst({
      where: { id, shopId, isActive: true },
      select: { id: true },
    });

    if (!category) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: { categoryId: 'Kategoriya topilmadi yoki faol emas.' },
      });
    }
  }

  private async assertUniqueCategoryName(shopId: string, name: string, exceptId?: string) {
    const existing = await this.prisma.productCategory.findFirst({
      where: { shopId, name, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException({
        message: "Ma'lumotlarni tekshiring.",
        errors: { name: 'Bu kategoriya nomi allaqachon mavjud.' },
      });
    }
  }

  private async assertUniqueSkuAndBarcode(
    shopId: string,
    input: Pick<ProductCreateInput, 'sku' | 'barcode'>,
    exceptId?: string,
  ) {
    if (input.sku) {
      const existingSku = await this.prisma.product.findFirst({
        where: { shopId, sku: input.sku, ...(exceptId ? { id: { not: exceptId } } : {}) },
        select: { id: true },
      });

      if (existingSku) {
        throw new ConflictException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { sku: 'Bu SKU ushbu dokonda allaqachon mavjud.' },
        });
      }
    }

    if (input.barcode) {
      const existingBarcode = await this.prisma.product.findFirst({
        where: {
          shopId,
          barcode: input.barcode,
          ...(exceptId ? { id: { not: exceptId } } : {}),
        },
        select: { id: true },
      });

      if (existingBarcode) {
        throw new ConflictException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { barcode: 'Bu barcode ushbu dokonda allaqachon mavjud.' },
        });
      }
    }
  }

  private productWhere(shopId: string, query: ProductListQuery): Prisma.ProductWhereInput {
    const filters: Prisma.ProductWhereInput[] = [{ shopId }];

    if (query.status) {
      filters.push({ status: query.status });
    }

    if (query.categoryId) {
      filters.push({ categoryId: query.categoryId });
    }

    if (query.q) {
      filters.push({
        OR: [
          { name: { contains: query.q, mode: 'insensitive' } },
          { sku: { contains: query.q, mode: 'insensitive' } },
          { barcode: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }

    return { AND: filters };
  }

  private productOrderBy(query: ProductListQuery): Prisma.ProductOrderByWithRelationInput[] {
    const direction = query.sortOrder;
    if (query.sortBy === 'name') return [{ name: direction }];
    if (query.sortBy === 'salePrice') return [{ salePrice: direction }];
    if (query.sortBy === 'updatedAt') return [{ updatedAt: direction }];
    return [{ createdAt: direction }];
  }

  private productData(shopId: string, input: ProductCreateInput): Prisma.ProductCreateInput {
    return {
      shop: { connect: { id: shopId } },
      category: { connect: { id: input.categoryId } },
      name: input.name,
      description: input.description,
      sku: input.sku,
      barcode: input.barcode,
      salePrice: new Prisma.Decimal(input.salePrice),
      costPrice: new Prisma.Decimal(input.costPrice),
      unit: input.unit,
      status: input.status,
      imageUrl: input.imageUrl,
      lowStockThreshold: input.lowStockThreshold ?? null,
      trackStock: input.trackStock ?? false,
      showInTelegramShop: input.showInTelegramShop ?? false,
      archivedAt: input.status === ProductStatus.ARCHIVED ? new Date() : null,
    };
  }

  private productUpdateData(input: ProductUpdateInput): Prisma.ProductUpdateInput {
    return {
      category: input.categoryId ? { connect: { id: input.categoryId } } : undefined,
      name: input.name,
      description: input.description,
      sku: input.sku,
      barcode: input.barcode,
      salePrice: input.salePrice === undefined ? undefined : new Prisma.Decimal(input.salePrice),
      costPrice: input.costPrice === undefined ? undefined : new Prisma.Decimal(input.costPrice),
      unit: input.unit,
      status: input.status,
      imageUrl: input.imageUrl,
      lowStockThreshold:
        input.lowStockThreshold === undefined ? undefined : (input.lowStockThreshold ?? null),
      trackStock: input.trackStock,
      showInTelegramShop: input.showInTelegramShop,
      archivedAt:
        input.status === ProductStatus.ARCHIVED
          ? new Date()
          : input.status === ProductStatus.ACTIVE || input.status === ProductStatus.INACTIVE
            ? null
            : undefined,
    };
  }

  private categorySelect() {
    return {
      id: true,
      shopId: true,
      name: true,
      description: true,
      isActive: true,
      archivedAt: true,
      createdAt: true,
      updatedAt: true,
    } satisfies Prisma.ProductCategorySelect;
  }

  private productSelect() {
    return {
      id: true,
      shopId: true,
      categoryId: true,
      name: true,
      description: true,
      sku: true,
      barcode: true,
      salePrice: true,
      costPrice: true,
      unit: true,
      status: true,
      imageUrl: true,
      lowStockThreshold: true,
      trackStock: true,
      showInTelegramShop: true,
      inventoryBalance: { select: { quantityOnHand: true, quantityReserved: true } },
      archivedAt: true,
      createdAt: true,
      updatedAt: true,
      category: { select: { id: true, name: true, isActive: true } },
    } satisfies Prisma.ProductSelect;
  }

  private serializeCategory(category: {
    id: string;
    shopId: string;
    name: string;
    description: string | null;
    isActive: boolean;
    archivedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      ...category,
      archivedAt: category.archivedAt?.toISOString() ?? null,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    };
  }

  private serializeProduct(product: {
    id: string;
    shopId: string;
    categoryId: string;
    name: string;
    description: string | null;
    sku: string | null;
    barcode: string | null;
    salePrice: Prisma.Decimal;
    costPrice: Prisma.Decimal;
    unit: string;
    status: string;
    imageUrl: string | null;
    lowStockThreshold: number | null;
    trackStock: boolean;
    showInTelegramShop: boolean;
    inventoryBalance: { quantityOnHand: Prisma.Decimal; quantityReserved: Prisma.Decimal } | null;
    archivedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    category: { id: string; name: string; isActive: boolean };
  }) {
    return {
      ...product,
      salePrice: product.salePrice.toString(),
      costPrice: product.costPrice.toString(),
      archivedAt: product.archivedAt?.toISOString() ?? null,
      quantityOnHand: product.inventoryBalance?.quantityOnHand.toString() ?? '0',
      quantityReserved: product.inventoryBalance?.quantityReserved.toString() ?? '0',
      createdAt: product.createdAt.toISOString(),
      updatedAt: product.updatedAt.toISOString(),
    };
  }
}
