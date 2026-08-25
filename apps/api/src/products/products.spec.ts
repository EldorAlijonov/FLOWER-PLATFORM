import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { permissionsForRole } from '../crm-admin/crm-permissions';
import { requiredShopPermissionsKey } from '../crm-admin/require-shop-permissions.decorator';
import { ShopPermissionsGuard } from '../crm-admin/shop-permissions.guard';
import { productCreateSchema } from './products.dto';
import { ProductsService } from './products.service';

type CategoryRow = {
  id: string;
  shopId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type ProductRow = {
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
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

async function expectStatus(promise: Promise<unknown>, status: number, label: string) {
  try {
    await promise;
  } catch (error) {
    const actual = (error as NotFoundException).getStatus?.();
    assert(actual === status, `${label}: expected ${status}, got ${actual}`);
    return;
  }

  throw new Error(`${label}: expected error status ${status}`);
}

function user(shopId: string, role = 'OWNER') {
  return {
    id: `${shopId}-user`,
    login: `${shopId}-owner`,
    fullName: 'Owner',
    role,
    shopId,
    shopName: shopId,
    permissions: permissionsForRole(role),
  };
}

function makeService() {
  const now = new Date('2026-08-23T00:00:00.000Z');
  const categories: CategoryRow[] = [
    {
      id: '11111111-1111-4111-8111-111111111111',
      shopId: 'shop-a',
      name: 'Buketlar',
      description: null,
      isActive: true,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '22222222-2222-4222-8222-222222222222',
      shopId: 'shop-b',
      name: 'Buketlar',
      description: null,
      isActive: true,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  ];
  const products: ProductRow[] = [
    productRow('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'shop-a', categories[0].id, 'Shop A Rose', 'ROSE-001'),
    productRow('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'shop-b', categories[1].id, 'Shop B Rose', 'ROSE-001'),
  ];
  let sequence = 1;
  const prisma = {
    productCategory: {
      findMany: async ({ where }: { where: { shopId: string; isActive?: boolean } }) =>
        categories.filter(
          (category) =>
            category.shopId === where.shopId &&
            (where.isActive === undefined || category.isActive === where.isActive),
        ),
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        categories.find((category) => matchesCategory(category, where)) ?? null,
      create: async ({ data }: { data: { shopId: string; name: string; description?: string } }) => {
        const category: CategoryRow = {
          id: `category-${sequence++}`,
          shopId: data.shopId,
          name: data.name,
          description: data.description ?? null,
          isActive: true,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        categories.push(category);
        return category;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<CategoryRow> }) => {
        const category = categories.find((item) => item.id === where.id)!;
        Object.assign(category, data, { updatedAt: now });
        return category;
      },
    },
    product: {
      count: async ({ where }: { where: Prisma.ProductWhereInput }) =>
        products.filter((product) => matchesProduct(product, where)).length,
      findMany: async ({ where }: { where: Prisma.ProductWhereInput }) =>
        products.filter((product) => matchesProduct(product, where)).map(withCategory(categories)),
      findFirst: async ({ where }: { where: Record<string, unknown> }) => {
        const product = products.find((item) => matchesProduct(item, where));
        return product ? withCategory(categories)(product) : null;
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const product = productRow(
          `product-${sequence++}`,
          ((data.shop as { connect: { id: string } }).connect.id),
          ((data.category as { connect: { id: string } }).connect.id),
          data.name as string,
          (data.sku as string | undefined) ?? null,
        );
        product.barcode = (data.barcode as string | undefined) ?? null;
        product.salePrice = data.salePrice as Prisma.Decimal;
        product.costPrice = data.costPrice as Prisma.Decimal;
        product.status = data.status as string;
        products.push(product);
        return withCategory(categories)(product);
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const product = products.find((item) => item.id === where.id)!;
        if (data.status) product.status = data.status as string;
        if (data.archivedAt !== undefined) product.archivedAt = data.archivedAt as Date | null;
        if (data.name) product.name = data.name as string;
        if (data.sku !== undefined) product.sku = data.sku as string | null;
        product.updatedAt = now;
        return withCategory(categories)(product);
      },
    },
  };
  const service = new ProductsService(prisma as never, { record: async () => undefined } as never);

  return { service, categories, products };
}

async function testTenantIsolation() {
  const { service } = makeService();
  const shopA = user('shop-a');
  const shopBProductId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  await expectStatus(service.getProduct(shopA, shopBProductId), 404, 'cross-shop get');
  await expectStatus(
    service.updateProduct(shopA, shopBProductId, { name: 'Bypass' }),
    404,
    'cross-shop patch',
  );
  await expectStatus(service.archiveProduct(shopA, shopBProductId), 404, 'cross-shop archive');
}

function testPermissionGuard() {
  const guard = new ShopPermissionsGuard({
    getAllAndOverride: (key: string) => (key === requiredShopPermissionsKey ? ['products.create'] : undefined),
  } as never);

  assert(
    guard.canActivate(contextWithPermissions(permissionsForRole('OWNER')) as never),
    'owner can create products',
  );

  try {
    guard.canActivate(contextWithPermissions(permissionsForRole('STAFF')) as never);
  } catch (error) {
    assert((error as ForbiddenException).getStatus?.() === 403, 'staff create denied');
    return;
  }

  throw new Error('staff create should be denied');
}

async function testValidation() {
  assert(!productCreateSchema.safeParse({ name: '', salePrice: '1', costPrice: '1' }).success, 'empty name invalid');
  assert(
    !productCreateSchema
      .safeParse({
        name: 'Rose',
        categoryId: '11111111-1111-4111-8111-111111111111',
        salePrice: '-1',
        costPrice: '1',
        unit: 'PIECE',
      })
      .success,
    'negative price invalid',
  );

  const { service } = makeService();
  await expectStatus(
    service.createProduct(user('shop-a'), {
      name: 'Invalid Category',
      categoryId: '22222222-2222-4222-8222-222222222222',
      salePrice: '10000',
      costPrice: '5000',
      unit: 'PIECE',
      status: 'ACTIVE',
    }),
    400,
    'invalid category',
  );
  await expectStatus(
    service.createProduct(user('shop-a'), {
      name: 'Duplicate SKU',
      categoryId: '11111111-1111-4111-8111-111111111111',
      salePrice: '10000',
      costPrice: '5000',
      unit: 'PIECE',
      status: 'ACTIVE',
      sku: 'ROSE-001',
    }),
    409,
    'duplicate SKU within shop',
  );
}

async function testArchiveAndRestore() {
  const { service, products } = makeService();
  const shopA = user('shop-a');
  const productId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  await service.archiveProduct(shopA, productId);
  assert(products.find((product) => product.id === productId)?.status === 'ARCHIVED', 'archive keeps product row');

  const activeList = await service.listProducts(shopA, {
    page: 1,
    limit: 20,
    status: 'ACTIVE',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  assert(activeList.items.length === 0, 'archived hidden from active list');

  const archivedList = await service.listProducts(shopA, {
    page: 1,
    limit: 20,
    status: 'ARCHIVED',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  assert(archivedList.items.length === 1, 'archived filter finds product');

  await service.restoreProduct(shopA, productId);
  assert(products.find((product) => product.id === productId)?.status === 'ACTIVE', 'restore activates product');
}

async function testCrossShopSkuAllowed() {
  const { service } = makeService();
  const created = await service.createProduct(user('shop-b'), {
    name: 'Another Shop B SKU',
    categoryId: '22222222-2222-4222-8222-222222222222',
    salePrice: '10000',
    costPrice: '5000',
    unit: 'PIECE',
    status: 'ACTIVE',
    sku: 'ROSE-002',
  });

  assert(created.sku === 'ROSE-002', 'new SKU created in shop B');

  await expectStatus(
    service.createProduct(user('shop-b'), {
      name: 'Duplicate Shop B SKU',
      categoryId: '22222222-2222-4222-8222-222222222222',
      salePrice: '10000',
      costPrice: '5000',
      unit: 'PIECE',
      status: 'ACTIVE',
      sku: 'ROSE-001',
    }),
    409,
    'same shop SKU duplicate blocked',
  );
}

function productRow(id: string, shopId: string, categoryId: string, name: string, sku: string | null): ProductRow {
  const now = new Date('2026-08-23T00:00:00.000Z');
  return {
    id,
    shopId,
    categoryId,
    name,
    description: null,
    sku,
    barcode: null,
    salePrice: new Prisma.Decimal('180000'),
    costPrice: new Prisma.Decimal('120000'),
    unit: 'PIECE',
    status: 'ACTIVE',
    imageUrl: null,
    lowStockThreshold: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

function withCategory(categories: CategoryRow[]) {
  return (product: ProductRow) => ({
    ...product,
    category: categories.find((category) => category.id === product.categoryId)!,
  });
}

function matchesCategory(category: CategoryRow, where: Record<string, unknown>) {
  if (where.id && category.id !== where.id) return false;
  if (where.shopId && category.shopId !== where.shopId) return false;
  if (where.name && category.name !== where.name) return false;
  if (where.isActive !== undefined && category.isActive !== where.isActive) return false;
  if (typeof where.id === 'object' && where.id && 'not' in where.id && category.id === where.id.not) {
    return false;
  }
  return true;
}

function matchesProduct(product: ProductRow, where: Record<string, unknown>): boolean {
  const andFilters = where.AND as Record<string, unknown>[] | undefined;
  if (andFilters) return andFilters.every((filter) => matchesProduct(product, filter));
  if (where.id && product.id !== where.id) return false;
  if (where.shopId && product.shopId !== where.shopId) return false;
  if (where.categoryId && product.categoryId !== where.categoryId) return false;
  if (where.status && product.status !== where.status) return false;
  if (where.sku && product.sku !== where.sku) return false;
  if (where.barcode && product.barcode !== where.barcode) return false;
  if (typeof where.id === 'object' && where.id && 'not' in where.id && product.id === where.id.not) {
    return false;
  }
  return true;
}

function contextWithPermissions(permissions: string[]) {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user: { permissions } }) }),
    getHandler: () => ({}),
    getClass: () => ({}),
  };
}

async function run() {
  await testTenantIsolation();
  testPermissionGuard();
  await testValidation();
  await testArchiveAndRestore();
  await testCrossShopSkuAllowed();
  console.log('Products module tests passed.');
}

void run();
