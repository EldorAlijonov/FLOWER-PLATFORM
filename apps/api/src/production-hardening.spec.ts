import { ForbiddenException } from '@nestjs/common';
import { PlatformSecurityService } from './platform-security/platform-security.service';
import { PlatformShopsService } from './platform-shops/platform-shops.service';
import { PlatformSystemService } from './platform-system/platform-system.service';
import { PasswordService } from './auth/password.service';
import { createSessionToken, hashSessionToken } from './auth/session-cookie';

function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

async function expectStatus(promise: Promise<unknown>, status: number, label: string) {
  try {
    await promise;
  } catch (error) {
    const actual = (error as ForbiddenException).getStatus?.();
    assert(actual === status, `${label}: expected ${status}, got ${actual}`);
    return;
  }

  throw new Error(`${label}: expected error status ${status}`);
}

async function testTemporaryPasswordNeverPersisted() {
  let createdOwnerData: Record<string, unknown> | undefined;
  let resetOwnerData: Record<string, unknown> | undefined;
  const createdAt = new Date('2026-08-23T00:00:00.000Z');
  const shop = {
    id: 'shop-1',
    name: 'Lola',
    ownerName: 'Owner',
    phone: '+998901234567',
    plan: 'START',
    status: 'ACTIVE',
    subscriptionStatus: 'ACTIVE',
    subscriptionStartAt: null,
    subscriptionEndAt: null,
    createdAt,
    users: [{ login: 'owner' }],
  };
  const prisma = {
    user: {
      findUnique: async () => null,
      findFirst: async () => ({ id: 'owner-1', login: 'owner' }),
    },
    platformUser: { findUnique: async () => null },
    shop: {
      findUnique: async () => ({ id: shop.id, name: shop.name }),
    },
    $transaction: async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({
        shop: {
          create: async () => shop,
          update: async () => undefined,
        },
        user: {
          create: async ({ data }: { data: Record<string, unknown> }) => {
            createdOwnerData = data;
            return {
              id: 'owner-1',
              shopId: shop.id,
              fullName: 'Owner',
              login: 'owner',
              role: 'OWNER',
              status: 'ACTIVE',
              mustChangePassword: true,
            };
          },
          update: async ({ data }: { data: Record<string, unknown> }) => {
            resetOwnerData = data;
          },
          findMany: async () => [],
        },
        authSession: {
          updateMany: async () => ({ count: 1 }),
        },
        auditLog: {
          create: async () => undefined,
        },
      }),
  };
  const notifications = { createForPlatformAdmins: async () => [] };
  const service = new PlatformShopsService(
    prisma as never,
    new PasswordService(),
    notifications as never,
  );

  const created = await service.createShop(
    {
      name: shop.name,
      ownerName: shop.ownerName,
      phone: shop.phone,
      login: 'owner',
      plan: 'START',
    },
    'platform-1',
  );
  const reset = await service.resetOwnerPassword(shop.id, 'platform-1');

  assert(typeof created.temporaryPassword === 'string', 'create response returns one-time password');
  assert(typeof reset.temporaryPassword === 'string', 'reset response returns one-time password');
  assert(!('temporaryPassword' in (createdOwnerData ?? {})), 'create does not persist plaintext password');
  assert(!('temporaryPassword' in (resetOwnerData ?? {})), 'reset does not persist plaintext password');
  assert(createdOwnerData?.mustChangePassword === true, 'create marks mustChangePassword');
  assert(resetOwnerData?.mustChangePassword === true, 'reset marks mustChangePassword');
}

async function testDeleteUsesArchiveSemantics() {
  let shopDeleted = false;
  let archived = false;
  let sessionsRevoked = false;
  const prisma = {
    shop: {
      findUnique: async () => ({ id: 'shop-1', name: 'Lola' }),
    },
    $transaction: async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({
        user: {
          findMany: async () => [{ id: 'user-1' }],
        },
        authSession: {
          updateMany: async () => {
            sessionsRevoked = true;
          },
        },
        shop: {
          update: async ({ data }: { data: { status: string } }) => {
            archived = data.status === 'ARCHIVED';
          },
          delete: async () => {
            shopDeleted = true;
          },
        },
        auditLog: {
          create: async () => undefined,
        },
      }),
  };
  const notifications = { createForPlatformAdmins: async () => [] };
  const service = new PlatformShopsService(
    prisma as never,
    new PasswordService(),
    notifications as never,
  );

  await service.deleteShop('shop-1', 'platform-1');

  assert(archived, 'delete endpoint archives shop');
  assert(sessionsRevoked, 'delete/archive revokes shop sessions');
  assert(!shopDeleted, 'delete endpoint does not hard delete shop');
}

async function testCurrentPlatformSessionCannotBeRevokedFromSecurityCenter() {
  const token = createSessionToken();
  const prisma = {
    authSession: {
      findFirst: async () => ({
        id: 'session-1',
        tokenHash: hashSessionToken(token),
        status: 'ACTIVE',
      }),
    },
  };
  const service = new PlatformSecurityService(prisma as never);

  await expectStatus(
    service.revokeSession('platform-1', 'session-1', token),
    403,
    'current platform session revoke',
  );
}

async function testSystemHealthContracts() {
  const healthy = new PlatformSystemService(
    { $queryRaw: async () => [{ '?column?': 1 }] } as never,
    { health: () => ({ status: 'UP' }) } as never,
  );
  const degraded = new PlatformSystemService(
    {
      $queryRaw: async () => {
        throw new Error('db down');
      },
    } as never,
    { health: () => ({ status: 'UP' }) } as never,
  );

  assert((await healthy.health()).status === 'HEALTHY', 'healthy system status');
  assert((await degraded.health()).status === 'DEGRADED', 'degraded system status');
  assert((await degraded.health()).database === 'DOWN', 'database down status');
}

async function run() {
  await testTemporaryPasswordNeverPersisted();
  await testDeleteUsesArchiveSemantics();
  await testCurrentPlatformSessionCannotBeRevokedFromSecurityCenter();
  await testSystemHealthContracts();
  console.log('Production hardening tests passed.');
}

void run();
