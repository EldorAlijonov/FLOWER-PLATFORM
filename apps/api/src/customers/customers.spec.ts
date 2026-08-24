import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { CustomerStatus, Prisma } from '@prisma/client';
import { permissionsForRole } from '../crm-admin/crm-permissions';
import { requiredShopPermissionsKey } from '../crm-admin/require-shop-permissions.decorator';
import { ShopPermissionsGuard } from '../crm-admin/shop-permissions.guard';
import { customerCreateSchema, customerListQuerySchema, normalizeUzPhone } from './customers.dto';
import { CustomersService } from './customers.service';

type CustomerRow = {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  secondaryPhone: string | null;
  address: string | null;
  note: string | null;
  birthday: Date | null;
  status: string;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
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
  const now = new Date('2026-08-24T00:00:00.000Z');
  const customers: CustomerRow[] = [
    customerRow('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'shop-a', 'Nargiza', '+998901234567', now),
    customerRow('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'shop-b', 'Madina', '+998901234567', now),
  ];
  let sequence = 1;
  const prisma = {
    customer: {
      count: async ({ where }: { where: Prisma.CustomerWhereInput }) =>
        customers.filter((customer) => matchesCustomer(customer, where)).length,
      findMany: async ({ where }: { where: Prisma.CustomerWhereInput }) =>
        customers.filter((customer) => matchesCustomer(customer, where)),
      findFirst: async ({ where }: { where: Record<string, unknown> }) =>
        customers.find((customer) => matchesCustomer(customer, where)) ?? null,
      create: async ({ data }: { data: Omit<CustomerRow, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'archivedAt'> }) => {
        const customer: CustomerRow = {
          id: `customer-${sequence++}`,
          ...data,
          secondaryPhone: data.secondaryPhone ?? null,
          address: data.address ?? null,
          note: data.note ?? null,
          birthday: data.birthday ?? null,
          status: CustomerStatus.ACTIVE,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        customers.push(customer);
        return customer;
      },
      update: async ({ where, data }: { where: { id: string }; data: Partial<CustomerRow> }) => {
        const customer = customers.find((item) => item.id === where.id)!;
        Object.assign(customer, data, { updatedAt: now });
        return customer;
      },
    },
  };
  const service = new CustomersService(prisma as never, { record: async () => undefined } as never);
  return { service, customers };
}

async function testTenantIsolation() {
  const { service } = makeService();
  const shopA = user('shop-a');
  const shopBCustomerId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  await expectStatus(service.getCustomer(shopA, shopBCustomerId), 404, 'cross-shop get');
  await expectStatus(
    service.updateCustomer(shopA, shopBCustomerId, { name: 'Bypass' }),
    404,
    'cross-shop patch',
  );
  await expectStatus(service.archiveCustomer(shopA, shopBCustomerId), 404, 'cross-shop archive');
  await expectStatus(service.restoreCustomer(shopA, shopBCustomerId), 404, 'cross-shop restore');
}

async function testPhoneUniqueAndNormalization() {
  const { service } = makeService();
  assert(normalizeUzPhone('+998 90 123 45 67') === '+998901234567', 'spaced phone normalizes');
  assert(normalizeUzPhone('998901234567') === '+998901234567', 'plain phone normalizes');
  assert(normalizeUzPhone('90 123 45 67') === '+998901234567', 'local phone normalizes');

  await expectStatus(
    service.createCustomer(user('shop-a'), {
      name: 'Duplicate',
      phone: normalizeUzPhone('+998 90 123 45 67'),
    }),
    409,
    'duplicate phone within shop',
  );

  const created = await service.createCustomer(user('shop-b'), {
    name: 'Allowed',
    phone: normalizeUzPhone('+998 91 123 45 67'),
  });
  assert(created.phone === '+998911234567', 'cross-shop different phone created');
}

function testPermissionGuard() {
  const readGuard = new ShopPermissionsGuard({
    getAllAndOverride: (key: string) => (key === requiredShopPermissionsKey ? ['customers.read'] : undefined),
  } as never);
  const createGuard = new ShopPermissionsGuard({
    getAllAndOverride: (key: string) => (key === requiredShopPermissionsKey ? ['customers.create'] : undefined),
  } as never);

  assert(readGuard.canActivate(contextWithPermissions(permissionsForRole('STAFF')) as never), 'staff can read');
  try {
    createGuard.canActivate(contextWithPermissions(permissionsForRole('STAFF')) as never);
  } catch (error) {
    assert((error as ForbiddenException).getStatus?.() === 403, 'staff create denied');
    return;
  }

  throw new Error('staff create should be denied');
}

function testValidation() {
  assert(!customerCreateSchema.safeParse({ name: '', phone: '+998901234567' }).success, 'empty name invalid');
  assert(!customerCreateSchema.safeParse({ name: 'Nargiza', phone: '123' }).success, 'invalid phone');
  assert(
    !customerCreateSchema
      .safeParse({ name: 'Nargiza', phone: '+998901234567', birthday: '2999-01-01' })
      .success,
    'future birthday invalid',
  );
  assert(!customerListQuerySchema.safeParse({ page: 0 }).success, 'malformed page invalid');
}

async function testArchiveAndRestore() {
  const { service, customers } = makeService();
  const shopA = user('shop-a');
  const customerId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  await service.archiveCustomer(shopA, customerId);
  assert(customers.find((customer) => customer.id === customerId)?.status === 'ARCHIVED', 'archive keeps row');

  const activeList = await service.listCustomers(shopA, {
    page: 1,
    limit: 20,
    status: 'ACTIVE',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  assert(activeList.items.length === 0, 'archived hidden from active list');

  const archivedList = await service.listCustomers(shopA, {
    page: 1,
    limit: 20,
    status: 'ARCHIVED',
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  assert(archivedList.items.length === 1, 'archived filter finds customer');

  await service.restoreCustomer(shopA, customerId);
  assert(customers.find((customer) => customer.id === customerId)?.status === 'ACTIVE', 'restore activates customer');
}

function customerRow(id: string, shopId: string, name: string, phone: string, now: Date): CustomerRow {
  return {
    id,
    shopId,
    name,
    phone,
    secondaryPhone: null,
    address: null,
    note: null,
    birthday: null,
    status: 'ACTIVE',
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

function matchesCustomer(customer: CustomerRow, where: Record<string, unknown>): boolean {
  const andFilters = where.AND as Record<string, unknown>[] | undefined;
  if (andFilters) return andFilters.every((filter) => matchesCustomer(customer, filter));
  if (where.id && customer.id !== where.id) return false;
  if (where.shopId && customer.shopId !== where.shopId) return false;
  if (where.status && customer.status !== where.status) return false;
  if (where.phone && customer.phone !== where.phone) return false;
  if (typeof where.id === 'object' && where.id && 'not' in where.id && customer.id === where.id.not) {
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
  await testPhoneUniqueAndNormalization();
  testPermissionGuard();
  testValidation();
  await testArchiveAndRestore();
  console.log('Customers module tests passed.');
}

void run();
