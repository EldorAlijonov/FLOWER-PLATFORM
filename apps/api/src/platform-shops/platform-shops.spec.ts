import { ForbiddenException } from '@nestjs/common';
import { AuthSessionScope } from '@prisma/client';
import { PlatformAuthGuard } from '../auth/platform-auth.guard';
import { PlatformShopsService } from './platform-shops.service';
import { listPlatformAuditQuerySchema, listPlatformShopsQuerySchema } from './platform-shops.dto';

function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

function makeShop(overrides: Record<string, unknown> = {}) {
  return {
    id: 'shop-a',
    name: 'Dinora Gullari',
    ownerName: 'Dinora',
    phone: '+998 90 123 45 67',
    plan: 'BUSINESS',
    status: 'ACTIVE',
    subscriptionStatus: 'ACTIVE',
    subscriptionStartAt: null,
    subscriptionEndAt: null,
    createdAt: new Date('2026-08-01T00:00:00.000Z'),
    updatedAt: new Date('2026-08-02T00:00:00.000Z'),
    users: [{ login: 'dinora' }],
    auditLogs: [],
    ...overrides,
  };
}

function mockService() {
  const calls: Record<string, unknown[]> = {
    shopCreate: [],
    shopCount: [],
    shopFindMany: [],
    shopGroupBy: [],
    shopUpdate: [],
    auditCount: [],
    auditFindMany: [],
    sessionUpdateMany: [],
    auditCreate: [],
  };
  const shops = [
    makeShop({ id: 'shop-new', name: 'New Flowers', createdAt: new Date('2026-08-03T00:00:00.000Z') }),
    makeShop({ id: 'shop-old', name: 'Old Flowers', plan: 'START', status: 'BLOCKED', createdAt: new Date('2026-08-01T00:00:00.000Z') }),
    makeShop({ id: 'shop-archived', name: 'Archived Flowers', plan: 'PRO', status: 'ARCHIVED', createdAt: new Date('2026-07-01T00:00:00.000Z') }),
  ];
  const shop = shops[0];
  const prisma = {
    shop: {
      count: async (args: unknown) => {
        calls.shopCount.push(args);
        const where = (args as { where?: { AND?: unknown[]; status?: string | Record<string, string>; createdAt?: unknown } } | undefined)?.where;
        if (where?.AND) return 125;
        if (!where) return shops.length;
        if (where.status === 'ACTIVE') return shops.filter((item) => item.status === 'ACTIVE').length;
        if (where.status === 'BLOCKED') return shops.filter((item) => item.status === 'BLOCKED').length;
        if (where.status === 'ARCHIVED') return shops.filter((item) => item.status === 'ARCHIVED').length;
        if (where.createdAt) return shops.filter((item) => item.createdAt >= new Date(Date.now() - 1000 * 60 * 60 * 24 * 30)).length;
        return 125;
      },
      findMany: async (args: unknown) => {
        calls.shopFindMany.push(args);
        return shops;
      },
      create: async (args: unknown) => {
        calls.shopCreate.push(args);
        return shop;
      },
      findUnique: async () => shop,
      groupBy: async (args: unknown) => {
        calls.shopGroupBy.push(args);
        return [
          { plan: 'START', _count: { id: 1 } },
          { plan: 'BUSINESS', _count: { id: 1 } },
          { plan: 'PRO', _count: { id: 1 } },
        ];
      },
      update: async (args: unknown) => {
        calls.shopUpdate.push(args);
        return shop;
      },
    },
    user: {
      findFirst: async () => ({ id: 'owner-a', login: 'dinora' }),
      findMany: async () => [{ id: 'owner-a' }],
      create: async () => ({
        id: 'owner-a',
        shopId: 'shop-a',
        fullName: 'Dinora',
        login: 'dinora',
        role: 'OWNER',
        status: 'ACTIVE',
        mustChangePassword: true,
      }),
      update: async () => ({ id: 'owner-a' }),
      findUnique: async () => null,
      updateMany: async () => ({ count: 1 }),
    },
    platformUser: {
      findUnique: async () => null,
    },
    authSession: {
      count: async () => 0,
      updateMany: async (args: unknown) => {
        calls.sessionUpdateMany.push(args);
        return { count: 1 };
      },
    },
    auditLog: {
      count: async (args: unknown) => {
        calls.auditCount.push(args);
        return 2;
      },
      findMany: async (args: unknown) => {
        calls.auditFindMany.push(args);
        return [
          {
            id: 'audit-new',
            action: 'SHOP_UPDATED',
            entity: 'SHOP',
            createdAt: new Date('2026-08-04T00:00:00.000Z'),
            metadata: { shopName: 'New Flowers' },
            shop: { id: 'shop-new', name: 'New Flowers' },
            platformUser: { id: 'platform-a', login: 'admin' },
            user: null,
          },
          {
            id: 'audit-old',
            action: 'SHOP_CREATED',
            entity: 'SHOP',
            createdAt: new Date('2026-08-02T00:00:00.000Z'),
            metadata: { shopName: 'Old Flowers' },
            shop: { id: 'shop-old', name: 'Old Flowers' },
            platformUser: { id: 'platform-a', login: 'admin' },
            user: null,
          },
        ];
      },
      create: async (args: unknown) => {
        calls.auditCreate.push(args);
        return args;
      },
    },
    notification: {
      findMany: async () => [],
    },
    $transaction: async (callback: (tx: unknown) => Promise<unknown>) => callback(prisma),
  };
  const service = new PlatformShopsService(
    prisma as never,
    { hash: async () => 'hashed-password' } as never,
    { createForPlatformAdmins: async () => undefined } as never,
  );

  return { service, calls };
}

async function testPaginationSearchFiltersAndSorting() {
  const { service, calls } = mockService();
  const result = await service.listShops({
    page: 2,
    limit: 20,
    q: 'dinora',
    status: 'ACTIVE',
    plan: 'BUSINESS',
    sort: 'name_asc',
  });
  const args = calls.shopFindMany[0] as {
    skip: number;
    take: number;
    orderBy: Record<string, string>;
    where: { AND: unknown[] };
  };

  assert(result.pagination.page === 2, 'pagination page is returned');
  assert(result.pagination.limit === 20, 'pagination limit is returned');
  assert(result.pagination.total === 125, 'pagination total is returned');
  assert(result.pagination.totalPages === 7, 'pagination total pages are calculated');
  assert(args.skip === 20, 'pagination skip is backend-driven');
  assert(args.take === 20, 'pagination take respects limit');
  assert(args.orderBy.name === 'asc', 'sorting happens in database query');
  assert(JSON.stringify(args.where).includes('dinora'), 'search is included in database query');
  assert(JSON.stringify(args.where).includes('ACTIVE'), 'status filter is included');
  assert(JSON.stringify(args.where).includes('BUSINESS'), 'plan filter is included');
}

function testQueryValidationAndAliases() {
  const maxLimit = listPlatformShopsQuerySchema.safeParse({ limit: '101' });
  const trimmedSearch = listPlatformShopsQuerySchema.parse({ q: '  dinora  ', sort: 'newest' });
  const emptySearch = listPlatformShopsQuerySchema.parse({ q: '   ' });

  assert(!maxLimit.success, 'limit above 100 is rejected');
  assert(trimmedSearch.q === 'dinora', 'search query is trimmed');
  assert(trimmedSearch.sort === 'created_desc', 'newest alias maps to created_desc');
  assert(emptySearch.q === undefined, 'empty search is ignored');
}

async function testShopUserGetsForbiddenFromPlatformGuard() {
  const guard = new PlatformAuthGuard({ getPlatformUserByToken: async () => undefined } as never);
  const context = {
    switchToHttp: () => ({
      getRequest: () => ({ headers: { cookie: 'fp_shop_session=shop-token' } }),
    }),
  };

  try {
    await guard.canActivate(context as never);
  } catch (error) {
    assert((error as ForbiddenException).getStatus?.() === 403, 'shop user gets 403');
    return;
  }

  throw new Error('shop user gets 403: expected exception');
}

async function testPlatformAdminCanAccessPlatformGuard() {
  const guard = new PlatformAuthGuard({
    getPlatformUserByToken: async () => ({ id: 'platform-a', login: 'admin' }),
  } as never);
  const request = { headers: { cookie: 'fp_platform_session=platform-token' } };
  const context = {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  };

  assert(await guard.canActivate(context as never), 'platform admin can access dashboard');
  assert('platformUser' in request, 'platform user is attached to request');
}

async function testDashboardRealCountsAndSafeResponse() {
  const { service, calls } = mockService();
  const dashboard = await service.getDashboard();
  const responseText = JSON.stringify(dashboard);

  assert(dashboard.shops.total === 3, 'dashboard total shops comes from db count');
  assert(dashboard.shops.active === 1, 'dashboard active shops count matches db');
  assert(dashboard.shops.blocked === 1, 'dashboard blocked shops count matches db');
  assert(dashboard.shops.archived === 1, 'dashboard archived shops count matches db');
  assert(dashboard.plans.START === 1, 'START plan count matches groupBy');
  assert(dashboard.plans.BUSINESS === 1, 'BUSINESS plan count matches groupBy');
  assert(dashboard.plans.PRO === 1, 'PRO plan count matches groupBy');
  assert(dashboard.recentShops[0].id === 'shop-new', 'recent shops newest first');
  assert(dashboard.recentActivity[0].id === 'audit-new', 'recent activity newest first');
  assert(
    (calls.shopFindMany[0] as { orderBy: { createdAt: string }; take: number }).orderBy
      .createdAt === 'desc',
    'recent shops query orders by newest first',
  );
  assert(
    (calls.auditFindMany[0] as { orderBy: { createdAt: string }; take: number }).orderBy
      .createdAt === 'desc',
    'recent audit query orders by newest first',
  );
  assert(!/password|passwordHash|temporaryPassword|sessionToken|cookie|secret/i.test(responseText), 'dashboard response has no secrets');
}

async function testAuditListQueryContract() {
  const { service, calls } = mockService();
  const result = await service.listAuditLogs({
    page: 3,
    limit: 20,
    q: 'bloklandi',
    action: 'SHOP_BLOCKED',
    shopId: '7d47b419-85ea-4c7d-9a28-31d74c2872f7',
    from: new Date('2026-08-01T00:00:00.000Z'),
    to: new Date('2026-08-24T00:00:00.000Z'),
    sort: 'oldest',
  });
  const args = calls.auditFindMany[0] as {
    skip: number;
    take: number;
    orderBy: { createdAt: string };
    where: { AND: unknown[] };
  };
  const whereText = JSON.stringify(args.where);

  assert(result.pagination.page === 3, 'audit pagination page is returned');
  assert(result.pagination.limit === 20, 'audit pagination limit is returned');
  assert(result.pagination.total === 2, 'audit pagination total is returned');
  assert(args.skip === 40, 'audit pagination skip is backend-driven');
  assert(args.take === 20, 'audit pagination take respects limit');
  assert(args.orderBy.createdAt === 'asc', 'audit oldest sort works');
  assert(whereText.includes('SHOP_BLOCKED'), 'audit action filter is included');
  assert(whereText.includes('7d47b419-85ea-4c7d-9a28-31d74c2872f7'), 'audit shop filter is included');
  assert(whereText.includes('2026-08-01'), 'audit from date is included');
  assert(whereText.includes('2026-08-24T23:59:59.999Z'), 'audit to date is inclusive');
  assert(whereText.includes('bloklandi'), 'audit search text is included');
}

function testAuditQueryValidation() {
  const badLimit = listPlatformAuditQuerySchema.safeParse({ limit: '101' });
  const badAction = listPlatformAuditQuerySchema.safeParse({ action: 'PASSWORD_LEAKED' });
  const parsed = listPlatformAuditQuerySchema.parse({ q: '  dinora  ', sort: 'oldest' });

  assert(!badLimit.success, 'audit limit above 100 is rejected');
  assert(!badAction.success, 'unknown audit action is rejected');
  assert(parsed.q === 'dinora', 'audit search query is trimmed');
  assert(parsed.sort === 'oldest', 'audit oldest sort is accepted');
}

async function testBlockUnblockArchiveAndResetSafety() {
  const { service, calls } = mockService();

  await service.blockShop('shop-a', 'platform-a');
  await service.unblockShop('shop-a', 'platform-a');
  const reset = await service.resetOwnerPassword('shop-a', 'platform-a');
  await service.archiveShop('shop-a', 'platform-a');

  assert(reset.temporaryPassword, 'reset returns one-time password');
  assert(!('passwordHash' in reset), 'reset response does not leak password hash');
  assert(
    calls.sessionUpdateMany.some((args) =>
      JSON.stringify(args).includes(AuthSessionScope.SHOP),
    ),
    'block/reset/archive revoke shop sessions',
  );
  assert(
    !calls.auditCreate.some((args) => JSON.stringify(args).includes(reset.temporaryPassword)),
    'temporary password is not written to audit metadata',
  );
  assert(
    calls.shopUpdate.some((args) => JSON.stringify(args).includes('ARCHIVED')),
    'archive uses soft status update',
  );
}

async function testShopAuditEventsRecordedOnce() {
  const { service, calls } = mockService();

  await service.createShop(
    {
      name: 'New Flowers',
      ownerName: 'Dinora',
      phone: '+998 90 123 45 67',
      login: 'new-owner',
      plan: 'BUSINESS',
    },
    'platform-a',
  );
  await service.updateShop('shop-a', { name: 'Updated Flowers' }, 'platform-a');
  await service.blockShop('shop-a', 'platform-a');
  await service.unblockShop('shop-a', 'platform-a');
  await service.archiveShop('shop-a', 'platform-a');
  await service.resetOwnerPassword('shop-a', 'platform-a');

  const actions = calls.auditCreate.map(
    (args) =>
      (args as { data: { action: string; metadata?: Record<string, unknown> } }).data.action,
  );

  for (const action of [
    'SHOP_CREATED',
    'SHOP_UPDATED',
    'SHOP_BLOCKED',
    'SHOP_UNBLOCKED',
    'SHOP_ARCHIVED',
    'OWNER_PASSWORD_RESET',
  ]) {
    assert(
      actions.filter((item) => item === action).length === 1,
      `${action} audit event is recorded exactly once`,
    );
  }

  assert(
    !calls.auditCreate.some((args) => /temporaryPassword|passwordHash|sessionToken|cookie|secret/i.test(JSON.stringify(args))),
    'audit event metadata does not contain secrets',
  );
}

async function run() {
  await testPaginationSearchFiltersAndSorting();
  testQueryValidationAndAliases();
  await testPlatformAdminCanAccessPlatformGuard();
  await testShopUserGetsForbiddenFromPlatformGuard();
  await testDashboardRealCountsAndSafeResponse();
  testAuditQueryValidation();
  await testAuditListQueryContract();
  await testBlockUnblockArchiveAndResetSafety();
  await testShopAuditEventsRecordedOnce();
  console.log('Platform shops tests passed.');
}

void run();
