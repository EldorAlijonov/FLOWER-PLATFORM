import { randomInt } from 'node:crypto';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PasswordService } from '../auth/password.service';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import type {
  CreatePlatformShopInput,
  CreateServicePlanInput,
  ListPlatformAuditQuery,
  ListPlatformShopsQuery,
  UpdateServicePlanInput,
  UpdateShopSubscriptionInput,
  UpdatePlatformShopInput,
} from './platform-shops.dto';

@Injectable()
export class PlatformShopsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly notifications: NotificationsService,
  ) {}

  async getDashboard() {
    const thirtyDaysAgo = new Date(Date.now() - 1000 * 60 * 60 * 24 * 30);
    const [
      totalShops,
      activeShops,
      blockedShops,
      archivedShops,
      createdLast30Days,
      planGroups,
      recentShops,
      recentAudit,
    ] = await Promise.all([
      this.prisma.shop.count(),
      this.prisma.shop.count({ where: { status: 'ACTIVE' } }),
      this.prisma.shop.count({ where: { status: 'BLOCKED' } }),
      this.prisma.shop.count({ where: { status: 'ARCHIVED' } }),
      this.prisma.shop.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
      this.prisma.shop.groupBy({
        by: ['plan'],
        _count: { id: true },
      }),
      this.prisma.shop.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: this.shopListSelect(),
      }),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: this.auditLogSelect(),
      }),
    ]);

    return {
      shops: {
        total: totalShops,
        active: activeShops,
        blocked: blockedShops,
        archived: archivedShops,
        createdLast30Days,
      },
      plans: {
        START: planGroups.find((group) => group.plan === 'START')?._count.id ?? 0,
        BUSINESS: planGroups.find((group) => group.plan === 'BUSINESS')?._count.id ?? 0,
        PRO: planGroups.find((group) => group.plan === 'PRO')?._count.id ?? 0,
      },
      recentShops: recentShops.map(this.serializeShop),
      recentActivity: recentAudit.map((log) => this.serializeAuditLog(log)),
    };
  }

  async listAuditLogs(query: ListPlatformAuditQuery) {
    const where = this.auditListWhere(query);
    const [total, logs] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: query.sort === 'oldest' ? 'asc' : 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: this.auditLogSelect(),
      }),
    ]);

    return {
      items: logs.map((log) => this.serializeAuditLog(log)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async deleteAuditLogs(ids: string[]) {
    const result = await this.prisma.auditLog.deleteMany({
      where: { id: { in: ids } },
    });

    return { ok: true, deleted: result.count };
  }

  async clearAuditLogs() {
    const result = await this.prisma.auditLog.deleteMany();

    return { ok: true, deleted: result.count };
  }

  async listPlans() {
    await this.ensureDefaultPlans();

    const [plans, planGroups, subscriptionGroups] = await Promise.all([
      this.prisma.servicePlan.findMany({
        orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
      }),
      this.prisma.shop.groupBy({
        by: ['plan'],
        where: { status: { not: 'ARCHIVED' } },
        _count: { id: true },
      }),
      this.prisma.shop.groupBy({
        by: ['subscriptionStatus'],
        where: { status: { not: 'ARCHIVED' } },
        _count: { id: true },
      }),
    ]);

    return {
      plans: plans.map((plan) => ({
        id: plan.id,
        code: plan.code,
        name: plan.name,
        description: plan.description,
        isActive: plan.isActive,
        maxBranches: plan.maxBranches,
        maxUsers: plan.maxUsers,
        features: arrayFromJson(plan.features),
        createdAt: plan.createdAt.toISOString(),
        updatedAt: plan.updatedAt.toISOString(),
        shopsCount: planGroups.find((group) => group.plan === plan.code)?._count.id ?? 0,
      })),
      subscriptionStatuses: {
        ACTIVE:
          subscriptionGroups.find((group) => group.subscriptionStatus === 'ACTIVE')?._count.id ?? 0,
        EXPIRED:
          subscriptionGroups.find((group) => group.subscriptionStatus === 'EXPIRED')?._count.id ??
          0,
        SUSPENDED:
          subscriptionGroups.find((group) => group.subscriptionStatus === 'SUSPENDED')?._count.id ??
          0,
      },
    };
  }

  async createPlan(input: CreateServicePlanInput, platformUserId: string) {
    try {
      const plan = await this.prisma.$transaction(async (tx) => {
        const created = await tx.servicePlan.create({
          data: {
            code: input.code,
            name: input.name,
            description: input.description,
            maxBranches: input.maxBranches,
            maxUsers: input.maxUsers,
            features: input.features as Prisma.InputJsonValue,
            isActive: input.isActive,
          },
        });

        await this.recordAudit(tx, {
          action: 'PLAN_CREATED',
          entity: 'SERVICE_PLAN',
          shopId: null,
          platformUserId,
          entityId: created.id,
          metadata: { planCode: created.code, planName: created.name },
        });

        return created;
      });

      return this.serializePlan(plan, 0);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ errors: { code: 'Bu tarif kodi allaqachon mavjud.' } });
      }

      throw error;
    }
  }

  async updatePlan(code: string, input: UpdateServicePlanInput, platformUserId: string) {
    await this.ensurePlanExists(code);
    const plan = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.servicePlan.update({
        where: { code },
        data: {
          name: input.name,
          description: input.description,
          maxBranches: input.maxBranches,
          maxUsers: input.maxUsers,
          features: input.features ? (input.features as Prisma.InputJsonValue) : undefined,
          isActive: input.isActive,
        },
      });

      await this.recordAudit(tx, {
        action: 'PLAN_UPDATED',
        entity: 'SERVICE_PLAN',
        shopId: null,
        platformUserId,
        entityId: updated.id,
        metadata: { planCode: updated.code, planName: updated.name },
      });

      return updated;
    });

    const shopsCount = await this.countShopsForPlan(plan.code);

    return this.serializePlan(plan, shopsCount);
  }

  async setPlanActive(code: string, isActive: boolean, platformUserId: string) {
    await this.ensurePlanExists(code);
    const plan = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.servicePlan.update({
        where: { code },
        data: { isActive },
      });

      await this.recordAudit(tx, {
        action: isActive ? 'PLAN_ACTIVATED' : 'PLAN_DEACTIVATED',
        entity: 'SERVICE_PLAN',
        shopId: null,
        platformUserId,
        entityId: updated.id,
        metadata: { planCode: updated.code, planName: updated.name },
      });

      return updated;
    });

    const shopsCount = await this.countShopsForPlan(plan.code);

    return this.serializePlan(plan, shopsCount);
  }

  async listShops(query: ListPlatformShopsQuery) {
    const where = this.shopListWhere(query);
    const orderBy = this.shopListOrderBy(query.sort);
    const [total, shops] = await Promise.all([
      this.prisma.shop.count({ where }),
      this.prisma.shop.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: this.shopListSelect(),
      }),
    ]);

    return {
      items: shops.map(this.serializeShop),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getShop(id: string) {
    const [shop, activeSessionCount, recentNotifications] = await Promise.all([
      this.prisma.shop.findUnique({
        where: { id },
        select: {
          ...this.shopListSelect(),
          updatedAt: true,
          users: {
            where: { role: 'OWNER' },
            orderBy: { createdAt: 'asc' },
            take: 1,
            select: {
              id: true,
              fullName: true,
              login: true,
              status: true,
              role: true,
              lastLoginAt: true,
              mustChangePassword: true,
            },
          },
          auditLogs: {
            orderBy: { createdAt: 'desc' },
            take: 5,
            select: this.auditLogSelect(),
          },
        },
      }),
      this.prisma.authSession.count({
        where: { scope: 'SHOP', status: 'ACTIVE', user: { shopId: id } },
      }),
      this.prisma.notification.findMany({
        where: { shopId: id },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          type: true,
          category: true,
          title: true,
          message: true,
          actionUrl: true,
          actionLabel: true,
          isRead: true,
          isImportant: true,
          isArchived: true,
          createdAt: true,
          readAt: true,
          archivedAt: true,
          metadata: true,
          shop: { select: { id: true, name: true } },
        },
      }),
    ]);

    if (!shop) {
      throw new NotFoundException({ message: "Do'kon topilmadi." });
    }

    const owner = shop.users[0] ?? null;

    return {
      ...this.serializeShop(shop),
      updatedAt: shop.updatedAt.toISOString(),
      owner: owner
        ? {
            ...owner,
            lastLoginAt: owner.lastLoginAt?.toISOString() ?? null,
          }
        : null,
      activeSessionCount,
      recentAudit: shop.auditLogs.map((log) => this.serializeAuditLog(log)),
      recentNotifications: recentNotifications.map((notification) => ({
        ...notification,
        createdAt: notification.createdAt.toISOString(),
        readAt: notification.readAt?.toISOString() ?? null,
        archivedAt: notification.archivedAt?.toISOString() ?? null,
      })),
    };
  }

  async createShop(input: CreatePlatformShopInput, platformUserId: string) {
    const login = input.login.trim();

    await this.assertLoginAvailable(login);
    const temporaryPassword = createTemporaryPassword();
    const passwordHash = await this.passwordService.hash(temporaryPassword);

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const shop = await tx.shop.create({
          data: {
            name: input.name,
            ownerName: input.ownerName,
            phone: input.phone,
            plan: input.plan,
            status: 'ACTIVE',
          },
          select: this.shopListSelect(),
        });

        const owner = await tx.user.create({
          data: {
            shopId: shop.id,
            fullName: input.ownerName,
            login,
            passwordHash,
            mustChangePassword: true,
            role: 'OWNER',
            status: 'ACTIVE',
          },
          select: this.ownerSelect(),
        });

        await this.createSubscriptionSnapshot(tx, {
          shopId: shop.id,
          planCode: input.plan,
          status: 'ACTIVE',
          startDate: new Date(),
        });

        await this.recordAudit(tx, {
          action: 'SHOP_CREATED',
          shopId: shop.id,
          platformUserId,
          metadata: { shopName: shop.name, ownerUserId: owner.id, ownerLogin: owner.login },
        });

        return { shop, owner };
      });
      await this.notifyShopCreated(result.shop.id, result.shop.name);

      return {
        shop: this.serializeShop(result.shop),
        owner: result.owner,
        temporaryPassword,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ errors: { login: 'Bu login allaqachon band.' } });
      }

      throw error;
    }
  }

  async updateShop(id: string, input: UpdatePlatformShopInput, platformUserId: string) {
    await this.ensureShopExists(id);
    const shop = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.shop.update({
        where: { id },
        data: {
          name: input.name,
          ownerName: input.ownerName,
          phone: input.phone,
          plan: input.plan,
        },
        select: this.shopListSelect(),
      });

      if (input.ownerName) {
        await tx.user.updateMany({
          where: { shopId: id, role: 'OWNER' },
          data: { fullName: input.ownerName },
        });
      }

      await this.recordAudit(tx, {
        action: 'SHOP_UPDATED',
        shopId: id,
        platformUserId,
        metadata: { shopName: updated.name },
      });

      return updated;
    });

    await this.notifyShopUpdated(shop.id, shop.name);

    return this.serializeShop(shop);
  }

  async updateSubscription(
    id: string,
    input: UpdateShopSubscriptionInput,
    platformUserId: string,
  ) {
    await this.ensureShopExists(id);
    const updated = await this.prisma.$transaction(async (tx) => {
      const shop = await tx.shop.update({
        where: { id },
        data: {
          plan: isLegacyShopPlan(input.planCode) ? input.planCode : undefined,
          subscriptionStatus: input.subscriptionStatus,
          subscriptionStartAt: input.subscriptionStartAt
            ? new Date(input.subscriptionStartAt)
            : input.subscriptionStartAt,
          subscriptionEndAt: input.subscriptionEndAt
            ? new Date(input.subscriptionEndAt)
            : input.subscriptionEndAt,
        },
        select: this.shopListSelect(),
      });

      await this.createSubscriptionSnapshot(tx, {
        shopId: id,
        planCode: input.planCode ?? shop.plan,
        status: input.subscriptionStatus,
        startDate: input.subscriptionStartAt ? new Date(input.subscriptionStartAt) : null,
        endDate: input.subscriptionEndAt ? new Date(input.subscriptionEndAt) : null,
      });

      await this.recordAudit(tx, {
        action:
          input.subscriptionStatus === 'SUSPENDED'
            ? 'SUBSCRIPTION_SUSPENDED'
            : input.subscriptionEndAt
              ? 'SUBSCRIPTION_EXTENDED'
              : 'SUBSCRIPTION_CHANGED',
        entity: 'SUBSCRIPTION',
        shopId: id,
        platformUserId,
        metadata: {
          shopName: shop.name,
          planCode: input.planCode ?? shop.plan,
          subscriptionStatus: input.subscriptionStatus,
          subscriptionEndAt: input.subscriptionEndAt ?? null,
        },
      });

      return shop;
    });

    await this.notifySubscriptionUpdated(
      updated.id,
      updated.name,
      updated.subscriptionStatus,
      updated.subscriptionEndAt,
    );

    return this.serializeShop(updated);
  }

  async blockShop(id: string, platformUserId: string) {
    const shop = await this.ensureShopExists(id);

    await this.prisma.$transaction(async (tx) => {
      await tx.shop.update({ where: { id }, data: { status: 'BLOCKED' } });
      await tx.authSession.updateMany({
        where: { scope: 'SHOP', user: { shopId: id }, status: 'ACTIVE' },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });
      await this.recordAudit(tx, {
        action: 'SHOP_BLOCKED',
        shopId: id,
        platformUserId,
        metadata: { shopName: shop.name },
      });
    });

    await this.notifyShopBlocked(id, shop.name);

    return this.getShop(id);
  }

  async unblockShop(id: string, platformUserId: string) {
    const shop = await this.ensureShopExists(id);

    await this.prisma.$transaction(async (tx) => {
      await tx.shop.update({ where: { id }, data: { status: 'ACTIVE' } });
      await this.recordAudit(tx, {
        action: 'SHOP_UNBLOCKED',
        shopId: id,
        platformUserId,
        metadata: { shopName: shop.name },
      });
    });

    await this.notifyShopUnblocked(id, shop.name);

    return this.getShop(id);
  }

  async resetOwnerPassword(id: string, platformUserId: string) {
    const shop = await this.ensureShopExists(id);
    const owner = await this.findOwner(id);
    const temporaryPassword = createTemporaryPassword();
    const passwordHash = await this.passwordService.hash(temporaryPassword);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: owner.id },
        data: { passwordHash, mustChangePassword: true },
      });
      await tx.authSession.updateMany({
        where: { userId: owner.id, scope: 'SHOP', status: 'ACTIVE' },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });
      await this.recordAudit(tx, {
        action: 'OWNER_PASSWORD_RESET',
        shopId: id,
        platformUserId,
        metadata: { shopName: shop.name, ownerUserId: owner.id, ownerLogin: owner.login },
      });
    });

    await this.notifyOwnerPasswordReset(id, shop.name);

    return {
      shopId: id,
      ownerLogin: owner.login,
      temporaryPassword,
    };
  }

  async archiveShop(id: string, platformUserId: string) {
    const shop = await this.ensureShopExists(id);

    await this.prisma.$transaction(async (tx) => {
      const users = await tx.user.findMany({
        where: { shopId: id },
        select: { id: true },
      });
      const userIds = users.map((user) => user.id);

      if (userIds.length > 0) {
        await tx.authSession.updateMany({
          where: { userId: { in: userIds }, status: 'ACTIVE' },
          data: { status: 'REVOKED', revokedAt: new Date() },
        });
      }

      await tx.shop.update({ where: { id }, data: { status: 'ARCHIVED' } });
      await this.recordAudit(tx, {
        action: 'SHOP_ARCHIVED',
        shopId: id,
        platformUserId,
        metadata: { shopName: shop.name },
      });
    });

    await this.notifyShopArchived(id, shop.name);

    return { ok: true };
  }

  async unarchiveShop(id: string, platformUserId: string) {
    const shop = await this.ensureShopExists(id);

    await this.prisma.$transaction(async (tx) => {
      await tx.shop.update({ where: { id }, data: { status: 'ACTIVE' } });
      await this.recordAudit(tx, {
        action: 'SHOP_UNARCHIVED',
        shopId: id,
        platformUserId,
        metadata: { shopName: shop.name },
      });
    });

    await this.notifyShopUnarchived(id, shop.name);

    return this.getShop(id);
  }

  async deleteShop(id: string, platformUserId: string) {
    await this.archiveShop(id, platformUserId);
    return { ok: true, archived: true };
  }

  async revokeShopSessions(id: string, platformUserId: string) {
    const shop = await this.ensureShopExists(id);
    const result = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.authSession.updateMany({
        where: { scope: 'SHOP', user: { shopId: id }, status: 'ACTIVE' },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });

      await this.recordAudit(tx, {
        action: 'SHOP_SESSIONS_REVOKED',
        shopId: id,
        platformUserId,
        metadata: { shopName: shop.name, revokedCount: revoked.count },
      });

      return revoked;
    });

    await this.notifications.createForPlatformAdmins({
      type: 'WARNING',
      category: 'SECURITY',
      title: "Shop sessiyalari bekor qilindi",
      message: `${shop.name} uchun ${result.count} ta sessiya bekor qilindi.`,
      shopId: id,
      actionUrl: `/service/shops/${id}`,
      actionLabel: "Ko'rish",
      metadata: { event: 'SHOP_SESSIONS_REVOKED', revokedCount: result.count },
    });

    return { ok: true, revoked: result.count };
  }

  private async assertLoginAvailable(login: string) {
    const [existingUser, existingPlatformUser] = await Promise.all([
      this.prisma.user.findUnique({ where: { login }, select: { id: true } }),
      this.prisma.platformUser.findUnique({ where: { login }, select: { id: true } }),
    ]);

    if (existingUser || existingPlatformUser) {
      throw new ConflictException({ errors: { login: 'Bu login allaqachon band.' } });
    }
  }

  private async ensureShopExists(id: string) {
    const shop = await this.prisma.shop.findUnique({
      where: { id },
      select: { id: true, name: true },
    });

    if (!shop) {
      throw new NotFoundException({ message: "Do'kon topilmadi." });
    }

    return shop;
  }

  private async findOwner(shopId: string) {
    const owner = await this.prisma.user.findFirst({
      where: { shopId, role: 'OWNER' },
      orderBy: { createdAt: 'asc' },
      select: { id: true, login: true },
    });

    if (!owner) {
      throw new NotFoundException({ message: "Do'kon owner accounti topilmadi." });
    }

    return owner;
  }

  private shopListSelect() {
    return {
      id: true,
      name: true,
      ownerName: true,
      phone: true,
      plan: true,
      status: true,
      subscriptionStatus: true,
      subscriptionStartAt: true,
      subscriptionEndAt: true,
      createdAt: true,
      users: {
        where: { role: 'OWNER' },
        orderBy: { createdAt: 'asc' },
        take: 1,
        select: { login: true },
      },
    } satisfies Prisma.ShopSelect;
  }

  private ownerSelect() {
    return {
      id: true,
      shopId: true,
      fullName: true,
      login: true,
      role: true,
      status: true,
      mustChangePassword: true,
    } satisfies Prisma.UserSelect;
  }

  private serializeShop(shop: {
    id: string;
    name: string;
    ownerName: string;
    phone: string;
    plan: string;
    status: string;
    subscriptionStatus: string;
    subscriptionStartAt?: Date | null;
    subscriptionEndAt?: Date | null;
    createdAt: Date;
    users?: Array<{ login: string }>;
  }) {
    return {
      id: shop.id,
      name: shop.name,
      ownerName: shop.ownerName,
      ownerLogin: shop.users?.[0]?.login ?? null,
      phone: shop.phone,
      plan: shop.plan,
      status: shop.status,
      subscriptionStatus: shop.subscriptionStatus,
      subscriptionStartAt: shop.subscriptionStartAt?.toISOString() ?? null,
      subscriptionEndAt: shop.subscriptionEndAt?.toISOString() ?? null,
      createdAt: shop.createdAt.toISOString(),
    };
  }

  private shopListWhere(query: ListPlatformShopsQuery): Prisma.ShopWhereInput {
    const filters: Prisma.ShopWhereInput[] = [];

    if (query.status) {
      filters.push({ status: query.status });
    } else {
      filters.push({ status: { not: 'ARCHIVED' } });
    }

    if (query.plan) {
      filters.push({ plan: query.plan });
    }

    if (query.subscriptionStatus) {
      filters.push({ subscriptionStatus: query.subscriptionStatus });
    }

    if (query.q) {
      filters.push({
        OR: [
          { name: { contains: query.q, mode: 'insensitive' } },
          { ownerName: { contains: query.q, mode: 'insensitive' } },
          { phone: { contains: query.q, mode: 'insensitive' } },
          { users: { some: { login: { contains: query.q, mode: 'insensitive' } } } },
        ],
      });
    }

    return { AND: filters };
  }

  private shopListOrderBy(sort: ListPlatformShopsQuery['sort']): Prisma.ShopOrderByWithRelationInput {
    if (sort === 'created_asc') return { createdAt: 'asc' };
    if (sort === 'name_asc') return { name: 'asc' };
    if (sort === 'name_desc') return { name: 'desc' };
    return { createdAt: 'desc' };
  }

  private auditLogSelect() {
    return {
      id: true,
      action: true,
      entity: true,
      createdAt: true,
      metadata: true,
      shop: { select: { id: true, name: true } },
      platformUser: { select: { id: true, login: true } },
      user: { select: { id: true, login: true, fullName: true } },
    } satisfies Prisma.AuditLogSelect;
  }

  private serializeAuditLog(log: {
    id: string;
    action: string;
    entity: string;
    createdAt: Date;
    metadata: Prisma.JsonValue | null;
    shop: { id: string; name: string } | null;
    platformUser: { id: string; login: string } | null;
    user: { id: string; login: string; fullName: string } | null;
  }) {
    return {
      id: log.id,
      action: log.action,
      entity: log.entity,
      createdAt: log.createdAt.toISOString(),
      actor: log.platformUser?.login ?? log.user?.fullName ?? log.user?.login ?? 'System',
      shop: log.shop ? { id: log.shop.id, name: log.shop.name } : null,
      description: this.auditDescription(log.action, log.metadata),
    };
  }

  private auditListWhere(query: ListPlatformAuditQuery): Prisma.AuditLogWhereInput {
    const filters: Prisma.AuditLogWhereInput[] = [];

    if (query.action) {
      filters.push({ action: query.action });
    }

    if (query.shopId) {
      filters.push({ shopId: query.shopId });
    }

    if (query.from || query.to) {
      const toDate = query.to ? endOfDay(query.to) : undefined;
      filters.push({
        createdAt: {
          gte: query.from,
          lte: toDate,
        },
      });
    }

    if (query.q) {
      const matchingActions = auditActionsForSearch(query.q);
      filters.push({
        OR: [
          { action: { contains: query.q, mode: 'insensitive' } },
          { entity: { contains: query.q, mode: 'insensitive' } },
          { shop: { name: { contains: query.q, mode: 'insensitive' } } },
          { platformUser: { login: { contains: query.q, mode: 'insensitive' } } },
          { user: { fullName: { contains: query.q, mode: 'insensitive' } } },
          { user: { login: { contains: query.q, mode: 'insensitive' } } },
          ...(matchingActions.length > 0 ? [{ action: { in: matchingActions } }] : []),
        ],
      });
    }

    return filters.length > 0 ? { AND: filters } : {};
  }

  private async ensureDefaultPlans() {
    await Promise.all(
      planDefinitions.map((plan) =>
        this.prisma.servicePlan.upsert({
          where: { code: plan.code },
          create: {
            code: plan.code,
            name: plan.name,
            description: plan.description,
            maxBranches: plan.maxBranches,
            maxUsers: plan.maxUsers,
            features: [...plan.features],
            isActive: plan.isActive,
          },
          update: {},
        }),
      ),
    );
  }

  private async ensurePlanExists(code: string) {
    const plan = await this.prisma.servicePlan.findUnique({
      where: { code },
      select: { id: true },
    });

    if (!plan) {
      throw new NotFoundException({ message: 'Tarif topilmadi.' });
    }

    return plan;
  }

  private async findPlanId(tx: Prisma.TransactionClient, code: string) {
    if (!('servicePlan' in tx)) return null;

    const plan = await tx.servicePlan.findUnique({
      where: { code },
      select: { id: true },
    });

    return plan?.id ?? null;
  }

  private async createSubscriptionSnapshot(
    tx: Prisma.TransactionClient,
    input: {
      shopId: string;
      planCode: string;
      status: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
      startDate?: Date | null;
      endDate?: Date | null;
    },
  ) {
    if (!('shopSubscription' in tx)) return;

    await tx.shopSubscription.create({
      data: {
        shopId: input.shopId,
        planCode: input.planCode,
        planId: await this.findPlanId(tx, input.planCode),
        status: input.status,
        startDate: input.startDate,
        endDate: input.endDate,
      },
    });
  }

  private serializePlan(
    plan: {
      id: string;
      code: string;
      name: string;
      description: string;
      maxBranches: number;
      maxUsers: number;
      features: Prisma.JsonValue;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
    },
    shopsCount: number,
  ) {
    return {
      id: plan.id,
      code: plan.code,
      name: plan.name,
      description: plan.description,
      isActive: plan.isActive,
      maxBranches: plan.maxBranches,
      maxUsers: plan.maxUsers,
      features: arrayFromJson(plan.features),
      createdAt: plan.createdAt.toISOString(),
      updatedAt: plan.updatedAt.toISOString(),
      shopsCount,
    };
  }

  private async countShopsForPlan(code: string) {
    if (!isLegacyShopPlan(code)) return 0;
    return this.prisma.shop.count({ where: { plan: code } });
  }

  private async recordAudit(
    tx: Prisma.TransactionClient,
    input: {
      action: string;
      entity?: string;
      shopId: string | null;
      platformUserId: string;
      entityId?: string | null;
      metadata?: Record<string, unknown>;
    },
  ) {
    await tx.auditLog.create({
      data: {
        action: input.action,
        entity: input.entity ?? 'SHOP',
        entityId: input.entityId ?? undefined,
        shopId: input.shopId ?? undefined,
        platformUserId: input.platformUserId,
        metadata: sanitizeAuditMetadata(input.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  private async notifyShopCreated(shopId: string, shopName: string) {
    await this.notifications.createForPlatformAdmins({
      type: 'SUCCESS',
      category: 'SHOP',
      title: "Yangi do'kon yaratildi",
      message: `${shopName} platformaga qo'shildi.`,
      shopId,
      actionUrl: `/service/shops/${shopId}`,
      actionLabel: "Ko'rish",
      metadata: { event: 'SHOP_CREATED' },
    });
  }

  private async notifyShopUpdated(shopId: string, shopName: string) {
    await this.notifications.createForPlatformAdmins({
      type: 'INFO',
      category: 'SHOP',
      title: "Do'kon ma'lumotlari yangilandi",
      message: `${shopName} ma'lumotlari yangilandi.`,
      shopId,
      actionUrl: `/service/shops/${shopId}`,
      actionLabel: "Ko'rish",
      metadata: { event: 'SHOP_UPDATED' },
    });
  }

  private async notifyShopBlocked(shopId: string, shopName: string) {
    await this.notifications.createForPlatformAdmins({
      type: 'WARNING',
      category: 'SHOP',
      title: "Do'kon bloklandi",
      message: `${shopName} vaqtincha bloklandi.`,
      shopId,
      actionUrl: `/service/shops/${shopId}`,
      actionLabel: "Ko'rish",
      isImportant: true,
      metadata: { event: 'SHOP_BLOCKED' },
    });
  }

  private async notifyShopUnblocked(shopId: string, shopName: string) {
    await this.notifications.createForPlatformAdmins({
      type: 'SUCCESS',
      category: 'SHOP',
      title: "Do'kon blokdan chiqarildi",
      message: `${shopName} yana faol holatga o'tkazildi.`,
      shopId,
      actionUrl: `/service/shops/${shopId}`,
      actionLabel: "Ko'rish",
      metadata: { event: 'SHOP_UNBLOCKED' },
    });
  }

  private async notifyOwnerPasswordReset(shopId: string, shopName: string) {
    await this.notifications.createForPlatformAdmins({
      type: 'WARNING',
      category: 'SECURITY',
      title: 'Owner paroli reset qilindi',
      message: `${shopName} owneri uchun yangi bir martalik parol yaratildi.`,
      shopId,
      actionUrl: `/service/shops/${shopId}`,
      actionLabel: "Ko'rish",
      isImportant: true,
      metadata: { event: 'OWNER_PASSWORD_RESET' },
    });
  }

  private async notifyShopArchived(shopId: string, shopName: string) {
    await this.notifications.createForPlatformAdmins({
      type: 'WARNING',
      category: 'SHOP',
      title: "Do'kon arxivlandi",
      message: `${shopName} arxivga o'tkazildi.`,
      shopId,
      actionUrl: `/service/shops/${shopId}`,
      actionLabel: "Ko'rish",
      metadata: { event: 'SHOP_ARCHIVED' },
    });
  }

  private async notifyShopUnarchived(shopId: string, shopName: string) {
    await this.notifications.createForPlatformAdmins({
      type: 'SUCCESS',
      category: 'SHOP',
      title: "Do'kon arxivdan chiqarildi",
      message: `${shopName} yana faol ro'yxatga qaytarildi.`,
      shopId,
      actionUrl: `/service/shops/${shopId}`,
      actionLabel: "Ko'rish",
      metadata: { event: 'SHOP_UNARCHIVED' },
    });
  }

  private async notifySubscriptionUpdated(
    shopId: string,
    shopName: string,
    subscriptionStatus: string,
    subscriptionEndAt?: Date | null,
  ) {
    const expired = subscriptionStatus === 'EXPIRED';

    await this.notifications.createForPlatformAdmins({
      type: expired ? 'ERROR' : 'INFO',
      category: 'SUBSCRIPTION',
      title: expired ? 'Obuna muddati tugadi' : 'Obuna holati yangilandi',
      message: expired
        ? `${shopName} obuna muddati tugadi.`
        : `${shopName} obuna holati ${subscriptionStatus} ga yangilandi.`,
      shopId,
      actionUrl: `/service/shops/${shopId}`,
      actionLabel: "Ko'rish",
      isImportant: expired,
      metadata: {
        event: expired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_UPDATED',
        subscriptionStatus,
        subscriptionEndAt: subscriptionEndAt?.toISOString() ?? null,
      },
    });
  }

  private async createSubscriptionWarnings() {
    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 7);
    const shops = await this.prisma.shop.findMany({
      where: {
        status: { not: 'ARCHIVED' },
        subscriptionEndAt: { lte: sevenDaysFromNow },
      },
      select: {
        id: true,
        name: true,
        subscriptionStatus: true,
        subscriptionEndAt: true,
      },
      take: 200,
      orderBy: { subscriptionEndAt: 'asc' },
    });

    await Promise.all(
      shops.map(async (shop) => {
        if (!shop.subscriptionEndAt) return;

        const endDateKey = shop.subscriptionEndAt.toISOString().slice(0, 10);
        const daysRemaining = Math.ceil(
          (shop.subscriptionEndAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
        );
        const expired = shop.subscriptionStatus === 'EXPIRED' || daysRemaining < 0;
        const bucket = expired ? 'expired' : [7, 3, 1].includes(daysRemaining) ? `${daysRemaining}days` : null;

        if (!bucket) return;

        await this.notifications.createForPlatformAdmins({
          type: expired ? 'ERROR' : 'WARNING',
          category: 'SUBSCRIPTION',
          title: expired ? 'Obuna muddati tugagan' : `Obuna tugashiga ${daysRemaining} kun qoldi`,
          message: expired
            ? `${shop.name} obuna muddati tugagan.`
            : `${shop.name} obunasi ${endDateKey} sanasida tugaydi.`,
          shopId: shop.id,
          actionUrl: `/service/shops/${shop.id}`,
          actionLabel: "Ko'rish",
          isImportant: true,
          eventKey: `subscription:${shop.id}:${bucket}:${endDateKey}`,
          metadata: {
            event: expired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_EXPIRING',
            bucket,
            subscriptionEndAt: shop.subscriptionEndAt.toISOString(),
          },
        });
      }),
    );
  }

  private auditDescription(action: string, metadata: unknown) {
    const data =
      metadata && typeof metadata === 'object' ? (metadata as Record<string, unknown>) : {};
    const shopName = typeof data.shopName === 'string' ? data.shopName : "Do'kon";

    if (action === 'SHOP_CREATED') return `${shopName} yaratildi.`;
    if (action === 'SHOP_UPDATED') return `${shopName} ma'lumotlari yangilandi.`;
    if (action === 'SHOP_BLOCKED') return `${shopName} bloklandi.`;
    if (action === 'SHOP_UNBLOCKED') return `${shopName} blokdan chiqarildi.`;
    if (action === 'OWNER_PASSWORD_RESET') return `${shopName} owner paroli reset qilindi.`;
    if (action === 'SHOP_ARCHIVED') return `${shopName} arxivlandi.`;
    if (action === 'SHOP_UNARCHIVED') return `${shopName} arxivdan chiqarildi.`;
    if (action === 'SHOP_SESSIONS_REVOKED') return `${shopName} sessiyalari bekor qilindi.`;
    if (action === 'SUBSCRIPTION_UPDATED' || action === 'SHOP_SUBSCRIPTION_UPDATED')
      return `${shopName} obuna holati yangilandi.`;
    if (action === 'PLATFORM_PASSWORD_CHANGED') return "Platform paroli o'zgartirildi.";
    if (action === 'SESSION_REVOKED') return 'Platform sessiyasi bekor qilindi.';

    return action;
  }
}

const planDefinitions = [
  {
    code: 'START',
    name: 'START',
    description: "Yangi yoki kichik do'konlar uchun asosiy boshqaruv paketi.",
    isActive: true,
    maxBranches: 1,
    maxUsers: 3,
    features: ['Asosiy CRM', "Do'kon boshqaruvi", 'Standart yordam'],
  },
  {
    code: 'BUSINESS',
    name: 'BUSINESS',
    description: "O'sayotgan do'konlar uchun kengaytirilgan boshqaruv paketi.",
    isActive: true,
    maxBranches: 3,
    maxUsers: 10,
    features: ['Kengaytirilgan hisobot', 'Jamoa boshqaruvi', 'Audit nazorati'],
  },
  {
    code: 'PRO',
    name: 'PRO',
    description: "Katta jamoa va tarmoqli do'konlar uchun professional paket.",
    isActive: true,
    maxBranches: 10,
    maxUsers: 50,
    features: ['Premium boshqaruv', 'Ustuvor yordam', 'Keng limitlar'],
  },
] as const;

function createTemporaryPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const chars = Array.from({ length: 10 }, () => alphabet[randomInt(0, alphabet.length)]);
  return `${chars.slice(0, 5).join('')}-${chars.slice(5).join('')}`;
}

function endOfDay(value: Date) {
  const next = new Date(value);
  next.setUTCHours(23, 59, 59, 999);
  return next;
}

function auditActionsForSearch(query: string) {
  const normalized = query.toLowerCase();
  const labels: Record<string, string[]> = {
    SHOP_CREATED: ["do'kon yaratildi", 'dokon yaratildi', 'yaratildi', 'created'],
    SHOP_UPDATED: ["do'kon tahrirlandi", 'dokon tahrirlandi', 'yangilandi', 'updated'],
    SHOP_BLOCKED: ["do'kon bloklandi", 'dokon bloklandi', 'bloklandi', 'blocked'],
    SHOP_UNBLOCKED: ["do'kon faollashtirildi", 'dokon faollashtirildi', 'faollashtirildi', 'unblocked'],
    SHOP_ARCHIVED: ["do'kon arxivlandi", 'dokon arxivlandi', 'arxivlandi', 'archived'],
    SHOP_UNARCHIVED: ["do'kon arxivdan chiqarildi", 'arxivdan chiqarildi', 'unarchived'],
    OWNER_PASSWORD_RESET: ['owner paroli reset qilindi', 'parol reset', 'password reset'],
    SHOP_SESSIONS_REVOKED: ['sessiyalar bekor qilindi', 'session revoked'],
    SUBSCRIPTION_UPDATED: ['obuna yangilandi', 'subscription updated'],
    PLATFORM_LOGIN_SUCCESS: ['platform login', 'kirish muvaffaqiyatli'],
    PLATFORM_LOGIN_FAILED: ['login muvaffaqiyatsiz', "noto'g'ri parol"],
    PLATFORM_LOGIN_CHANGED: ["login o'zgartirildi", 'login changed'],
    PLATFORM_PASSWORD_CHANGED: ["platform paroli o'zgartirildi", 'password changed'],
    SESSION_REVOKED: ['sessiya bekor qilindi', 'session revoked'],
  };

  return Object.entries(labels)
    .filter(([action, values]) =>
      action.toLowerCase().includes(normalized) ||
      values.some((value) => value.includes(normalized)),
    )
    .map(([action]) => action);
}

function arrayFromJson(value: Prisma.JsonValue) {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function isLegacyShopPlan(value: string | undefined): value is 'START' | 'BUSINESS' | 'PRO' {
  return value === 'START' || value === 'BUSINESS' || value === 'PRO';
}

function sanitizeAuditMetadata(metadata: Record<string, unknown>) {
  const blocked = ['password', 'token', 'refreshToken', 'secret', 'authorization'];
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(metadata)) {
    const normalized = key.toLowerCase();

    if (blocked.some((blockedKey) => normalized.includes(blockedKey.toLowerCase()))) {
      sanitized[key] = '[REDACTED]';
      continue;
    }

    sanitized[key] = value;
  }

  return sanitized;
}
