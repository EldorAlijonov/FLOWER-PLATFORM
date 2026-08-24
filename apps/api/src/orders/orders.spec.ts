import { ForbiddenException } from '@nestjs/common';
import { OrderStatus, Prisma } from '@prisma/client';
import { permissionsForRole } from '../crm-admin/crm-permissions';
import { requiredShopPermissionsKey } from '../crm-admin/require-shop-permissions.decorator';
import { ShopPermissionsGuard } from '../crm-admin/shop-permissions.guard';
import { orderCreateSchema } from './orders.dto';
import { OrdersService } from './orders.service';

// Test doubles intentionally accept Prisma-like dynamic argument bags.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

async function expectStatus(promise: Promise<unknown>, status: number, label: string) {
  try {
    await promise;
  } catch (error) {
    const actual = (error as { getStatus?: () => number }).getStatus?.();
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
  const now = new Date('2026-08-24T06:00:00.000Z');
  const customers = [
    { id: '11111111-1111-4111-8111-111111111111', shopId: 'shop-a', name: 'Nargiza', phone: '+998901112233', status: 'ACTIVE' },
    { id: '22222222-2222-4222-8222-222222222222', shopId: 'shop-b', name: 'Aziza', phone: '+998901112244', status: 'ACTIVE' },
  ];
  const products = [
    product('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'shop-a', 'Qizil atirgul', '25000'),
    product('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'shop-b', 'Oq atirgul', '30000'),
  ];
  const orders: Row[] = [];
  const orderItems: Row[] = [];
  const counters = new Map<string, number>();
  let sequence = 1;
  const db = {
    orderNumberCounter: {
      upsert: async ({ where, create, update }: Row) => {
        const current = counters.get(where.shopId);
        if (!current) {
          counters.set(create.shopId, create.nextValue);
          return { nextValue: create.nextValue };
        }
        const nextValue = current + update.nextValue.increment;
        counters.set(where.shopId, nextValue);
        return { nextValue };
      },
    },
    customer: {
      findFirst: async ({ where }: Row) => customers.find((item) => matches(item, where)) ?? null,
    },
    product: {
      findMany: async ({ where }: Row) =>
        products.filter((item) => where.id.in.includes(item.id) && item.shopId === where.shopId && item.status === where.status),
    },
    orderItem: {
      deleteMany: async ({ where }: Row) => {
        for (let index = orderItems.length - 1; index >= 0; index -= 1) {
          if (orderItems[index].orderId === where.orderId) orderItems.splice(index, 1);
        }
      },
    },
    order: {
      count: async () => orders.length,
      findMany: async () => orders.map((order) => hydrate(order, orderItems)),
      findFirst: async ({ where }: Row) => {
        const order = orders.find((item) => item.id === where.id && item.shopId === where.shopId);
        return order ? hydrate(order, orderItems) : null;
      },
      create: async ({ data }: Row) => {
        const row = {
          id: `order-${sequence++}`,
          ...data,
          createdAt: now,
          updatedAt: now,
          completedAt: null,
          cancelledAt: null,
          cancelReason: null,
          customer: customers.find((customer) => customer.id === data.customerId) ?? null,
          createdBy: { id: data.createdByUserId, fullName: 'Owner', login: 'owner' },
        };
        orders.push(row);
        for (const item of data.items.create) {
          orderItems.push({ id: `item-${sequence++}`, orderId: row.id, ...item });
        }
        return hydrate(row, orderItems);
      },
      update: async ({ where, data }: Row) => {
        const row = orders.find((item) => item.id === where.id)!;
        Object.assign(row, data, { updatedAt: now });
        if (data.items?.create) {
          for (const item of data.items.create) {
            orderItems.push({ id: `item-${sequence++}`, orderId: row.id, ...item });
          }
        }
        return hydrate(row, orderItems);
      },
    },
    $transaction: async (callback: (tx: Row) => Promise<unknown>) => callback(db),
  };
  const service = new OrdersService(db as never, { record: async () => undefined } as never);
  return { service, orders, products };
}

async function testTenantSecurityAndSnapshot() {
  const { service, products } = makeService();
  const shopA = user('shop-a');
  const created = await service.createOrder(shopA, {
    customerId: '11111111-1111-4111-8111-111111111111',
    fulfillmentType: 'PICKUP',
    scheduledAt: '2026-08-25T08:00:00.000Z',
    discount: '0',
    paidAmount: '0',
    items: [{ productId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', quantity: '2' }],
  });

  assert(created.orderNumber === 'ORD-000001', 'order number starts per shop');
  assert(created.total === '50000', 'backend calculates total from item snapshot');
  products[0].salePrice = new Prisma.Decimal('30000');
  const loaded = await service.getOrder(shopA, created.id);
  assert(loaded.items?.[0].unitPrice === '25000', 'product price snapshot remains unchanged');

  await expectStatus(
    service.createOrder(shopA, {
      customerId: '22222222-2222-4222-8222-222222222222',
      fulfillmentType: 'PICKUP',
      scheduledAt: '2026-08-25T08:00:00.000Z',
      discount: '0',
      paidAmount: '0',
      items: [{ productId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', quantity: '1' }],
    }),
    400,
    'cross-shop customer rejected',
  );
  await expectStatus(
    service.createOrder(shopA, {
      fulfillmentType: 'PICKUP',
      scheduledAt: '2026-08-25T08:00:00.000Z',
      discount: '0',
      paidAmount: '0',
      items: [{ productId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', quantity: '1' }],
    }),
    400,
    'cross-shop product rejected',
  );
  await expectStatus(service.getOrder(user('shop-b'), created.id), 404, 'cross-shop order get rejected');
}

async function testStateMachineAndMoney() {
  const { service } = makeService();
  const shopA = user('shop-a');
  const order = await service.createOrder(shopA, {
    fulfillmentType: 'PICKUP',
    scheduledAt: '2026-08-25T08:00:00.000Z',
    discount: '5000',
    paidAmount: '10000',
    items: [{ productId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', quantity: '2' }],
  });
  assert(order.subtotal === '50000', 'subtotal calculated');
  assert(order.total === '45000', 'discount applied');
  assert(order.remainingAmount === '35000', 'remaining calculated');

  await expectStatus(service.changeStatus(shopA, order.id, OrderStatus.READY), 409, 'NEW -> READY rejected');
  await expectStatus(service.changeStatus(shopA, order.id, OrderStatus.COMPLETED), 409, 'NEW -> COMPLETED rejected');
  await service.changeStatus(shopA, order.id, OrderStatus.CONFIRMED);
  await service.changeStatus(shopA, order.id, OrderStatus.PREPARING);
  await service.changeStatus(shopA, order.id, OrderStatus.READY);
  const completed = await service.changeStatus(shopA, order.id, OrderStatus.COMPLETED);
  await expectStatus(service.changeStatus(shopA, completed.id, OrderStatus.PREPARING), 409, 'COMPLETED -> PREPARING rejected');
}

function testValidationAndPermissions() {
  assert(
    !orderCreateSchema.safeParse({
      fulfillmentType: 'DELIVERY',
      scheduledAt: '2026-08-25T08:00:00.000Z',
      items: [{ productId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', quantity: '1' }],
    }).success,
    'delivery address required',
  );

  const guard = new ShopPermissionsGuard({
    getAllAndOverride: (key: string) => (key === requiredShopPermissionsKey ? ['orders.cancel'] : undefined),
  } as never);

  try {
    guard.canActivate(contextWithPermissions(permissionsForRole('STAFF')) as never);
  } catch (error) {
    assert((error as ForbiddenException).getStatus?.() === 403, 'staff cancel denied');
    return;
  }
  throw new Error('staff cancel should be denied');
}

function product(id: string, shopId: string, name: string, salePrice: string) {
  return {
    id,
    shopId,
    name,
    salePrice: new Prisma.Decimal(salePrice),
    costPrice: new Prisma.Decimal('10000'),
    status: 'ACTIVE',
  };
}

function matches(item: Row, where: Row) {
  return Object.entries(where).every(([key, value]) => item[key] === value);
}

function hydrate(order: Row, items: Row[]) {
  return {
    ...order,
    items: items.filter((item) => item.orderId === order.id),
    customer: order.customer ?? null,
    createdBy: order.createdBy ?? { id: order.createdByUserId, fullName: 'Owner', login: 'owner' },
  };
}

function contextWithPermissions(permissions: string[]) {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user: { permissions } }) }),
    getHandler: () => ({}),
    getClass: () => ({}),
  };
}

async function run() {
  await testTenantSecurityAndSnapshot();
  await testStateMachineAndMoney();
  testValidationAndPermissions();
  console.log('Orders module tests passed.');
}

void run();
