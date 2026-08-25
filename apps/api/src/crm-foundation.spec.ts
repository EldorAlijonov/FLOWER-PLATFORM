import { ForbiddenException } from '@nestjs/common';
import { CrmAdminService } from './crm-admin/crm-admin.service';
import { ownerPermissions, permissionsForRole } from './crm-admin/crm-permissions';
import { ShopPermissionsGuard } from './crm-admin/shop-permissions.guard';
import { requiredShopPermissionsKey } from './crm-admin/require-shop-permissions.decorator';
import { PlatformAuthGuard } from './auth/platform-auth.guard';
import { ShopAuthGuard } from './auth/shop-auth.guard';
import { AuthService } from './auth/auth.service';
import { PasswordService } from './auth/password.service';
import { hashSessionToken } from './auth/session-cookie';

function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

async function expectStatus(promise: Promise<unknown> | boolean, status: number, label: string) {
  try {
    if (typeof promise !== 'boolean') {
      await promise;
    }
  } catch (error) {
    const actual = (error as ForbiddenException).getStatus?.();
    assert(actual === status, `${label}: expected ${status}, got ${actual}`);
    return;
  }

  throw new Error(`${label}: expected error status ${status}`);
}

function httpContext(cookie: string, extraRequest: Record<string, unknown> = {}) {
  const request = {
    headers: { cookie },
    ...extraRequest,
  };

  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  };
}

function authServiceForSession(session: unknown) {
  const prisma = {
    authSession: {
      findUnique: async () => session,
      update: async () => undefined,
    },
  };

  return new AuthService(
    prisma as never,
    new PasswordService(),
    { assertAllowed: () => undefined, recordFailure: () => undefined, recordSuccess: () => undefined } as never,
    { record: async () => undefined } as never,
  );
}

function activeShopSession(token: string, overrides: Record<string, unknown> = {}) {
  return {
    id: 'session-1',
    scope: 'SHOP',
    status: 'ACTIVE',
    expiresAt: new Date(Date.now() + 60_000),
    lastSeenAt: new Date(),
    user: {
      id: 'user-1',
      login: 'owner',
      fullName: 'Owner',
      role: 'OWNER',
      shopId: 'shop-a',
      status: 'ACTIVE',
      mustChangePassword: false,
      shop: {
        id: 'shop-a',
        name: 'Dinora Gullari',
        plan: 'BUSINESS',
        status: 'ACTIVE',
      },
      ...overrides,
    },
    tokenHash: hashSessionToken(token),
  };
}

async function testOwnerCanAccessAppContext() {
  const token = 'shop-token';
  const guard = new ShopAuthGuard(authServiceForSession(activeShopSession(token)));

  assert(await guard.canActivate(httpContext(`fp_shop_session=${token}`) as never), 'owner /app guard');
}

async function testPlatformAdminCannotEnterAppAsShopUser() {
  const guard = new ShopAuthGuard({ getShopUserByToken: async () => undefined } as never);

  await expectStatus(
    guard.canActivate(httpContext('fp_platform_session=platform-token') as never),
    403,
    'platform admin /app isolation',
  );
}

async function testShopUserCannotEnterServicePanel() {
  const guard = new PlatformAuthGuard({ getPlatformUserByToken: async () => undefined } as never);

  await expectStatus(
    guard.canActivate(httpContext('fp_shop_session=shop-token') as never),
    403,
    'shop user /service isolation',
  );
}

async function testBlockedAndArchivedShopCannotAccessApp() {
  const token = 'shop-token';
  const blocked = authServiceForSession(
    activeShopSession(token, { shop: { id: 'shop-a', name: 'Blocked', plan: 'START', status: 'BLOCKED' } }),
  );
  const archived = authServiceForSession(
    activeShopSession(token, { shop: { id: 'shop-a', name: 'Archived', plan: 'START', status: 'ARCHIVED' } }),
  );

  await expectStatus(blocked.getShopUserByToken(token), 403, 'blocked shop app access');
  await expectStatus(archived.getShopUserByToken(token), 403, 'archived shop app access');
}

async function testMustChangePasswordCannotEnterCrm() {
  const guard = new ShopAuthGuard({
    getShopUserByToken: async () => ({ mustChangePassword: true }),
  } as never);

  await expectStatus(
    guard.canActivate(httpContext('fp_shop_session=shop-token') as never),
    403,
    'mustChangePassword /app access',
  );
}

function testCurrentShopContextIsServerScoped() {
  const service = new CrmAdminService(mockCrmPrisma() as never);
  const context = service.getContext({
    id: 'user-a',
    login: 'owner',
    fullName: 'Owner',
    role: 'OWNER',
    shopId: 'shop-a',
    shopName: 'Dinora Gullari',
    shopPlan: 'PRO',
    shopStatus: 'ACTIVE',
    permissions: ownerPermissions,
  });

  assert(context.shop.id === 'shop-a', 'current shop context returns authenticated shop');
  assert(context.shop.name === 'Dinora Gullari', 'current shop context returns shop name');
  assert(context.permissions.includes('settings.manage'), 'owner has all shop permissions');
}

async function testShopAUserCannotSelectShopBContext() {
  const service = new CrmAdminService(mockCrmPrisma() as never);
  const dashboard = await service.getDashboard({
    id: 'user-a',
    login: 'owner',
    fullName: 'Owner',
    role: 'OWNER',
    shopId: 'shop-a',
    shopName: 'Dinora Gullari',
    shopPlan: 'START',
    shopStatus: 'ACTIVE',
    permissions: ownerPermissions,
  });

  assert(dashboard.shop.id === 'shop-a', 'dashboard ignores client-selected shop ids');
}

function mockCrmPrisma() {
  return {
    order: {
      findMany: async () => [],
      count: async () => 0,
    },
  };
}

function testPermissionGuard() {
  const guard = new ShopPermissionsGuard({
    getAllAndOverride: (key: string) =>
      key === requiredShopPermissionsKey ? ['settings.manage'] : undefined,
  } as never);
  const allowedContext = httpContext('', {
    user: { permissions: permissionsForRole('OWNER') },
  });
  const deniedContext = httpContext('', {
    user: { permissions: permissionsForRole('STAFF') },
  });

  assert(guard.canActivate(allowedContext as never), 'owner passes permission guard');
  try {
    guard.canActivate(deniedContext as never);
  } catch (error) {
    const actual = (error as ForbiddenException).getStatus?.();
    assert(actual === 403, `staff denied permission guard: expected 403, got ${actual}`);
    return;
  }

  throw new Error('staff denied permission guard: expected error status 403');
}

async function run() {
  await testOwnerCanAccessAppContext();
  await testPlatformAdminCannotEnterAppAsShopUser();
  await testShopUserCannotEnterServicePanel();
  await testBlockedAndArchivedShopCannotAccessApp();
  await testMustChangePasswordCannotEnterCrm();
  testCurrentShopContextIsServerScoped();
  await testShopAUserCannotSelectShopBContext();
  testPermissionGuard();
  console.log('CRM foundation tests passed.');
}

void run();
