import { Injectable } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { TenantContext } from '../common/tenant/tenant-context';
import { PrismaService } from '../database/prisma.service';
import { crmNotificationEvents } from './crm-notification-events';

@Injectable()
export class CrmAdminService {
  constructor(private readonly prisma: PrismaService) {}

  getContext(user: ShopRequestUser) {
    return {
      shop: {
        id: user.shopId,
        name: user.shopName,
        plan: user.shopPlan ?? 'START',
        status: user.shopStatus ?? 'ACTIVE',
      },
      currentUser: {
        id: user.id,
        fullName: user.fullName,
        login: user.login,
        role: user.role,
      },
      permissions: user.permissions,
    };
  }

  async getDashboard(user: ShopRequestUser) {
    const tenant = TenantContext.get();
    const shopId = tenant?.shopId ?? user.shopId;
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);
    const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const [todayOrders, preparingOrders, readyOrders, upcomingOrders] = await Promise.all([
      this.prisma.order.findMany({
        where: { shopId, scheduledAt: { gte: startOfToday, lte: endOfToday } },
        orderBy: { scheduledAt: 'asc' },
        take: 5,
        select: this.dashboardOrderSelect(),
      }),
      this.prisma.order.count({ where: { shopId, status: OrderStatus.PREPARING } }),
      this.prisma.order.count({ where: { shopId, status: OrderStatus.READY } }),
      this.prisma.order.findMany({
        where: {
          shopId,
          status: { in: [OrderStatus.CONFIRMED, OrderStatus.PREPARING] },
          scheduledAt: { gte: now, lte: next24Hours },
        },
        orderBy: { scheduledAt: 'asc' },
        take: 5,
        select: this.dashboardOrderSelect(),
      }),
    ]);

    return {
      shop: {
        id: shopId,
        name: user.shopName,
        status: user.shopStatus ?? 'ACTIVE',
      },
      metrics: {
        todaySales: 0,
        todayOrders: todayOrders.length,
        preparingOrders,
        readyOrders,
        totalDebt: 0,
        todayExpenses: 0,
        lowStockProducts: 0,
      },
      blocks: {
        todayOrders: todayOrders.map((order) => this.serializeDashboardOrder(order)),
        upcomingOrders: upcomingOrders.map((order) => this.serializeDashboardOrder(order)),
        indebtedCustomers: [],
        lowStockProducts: [],
        recentSales: [],
        importantNotifications: [],
      },
    };
  }

  listNotifications(user: ShopRequestUser) {
    return {
      items: [],
      pagination: {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
      },
      scope: {
        shopId: user.shopId,
      },
      supportedEvents: crmNotificationEvents,
    };
  }

  getUnreadNotificationCount(user: ShopRequestUser) {
    return { count: 0, shopId: user.shopId };
  }

  private dashboardOrderSelect() {
    return {
      id: true,
      orderNumber: true,
      status: true,
      fulfillmentType: true,
      scheduledAt: true,
      total: true,
      remainingAmount: true,
      customer: { select: { id: true, name: true, phone: true } },
    } as const;
  }

  private serializeDashboardOrder(order: {
    id: string;
    orderNumber: string;
    status: string;
    fulfillmentType: string;
    scheduledAt: Date;
    total: { toString(): string };
    remainingAmount: { toString(): string };
    customer: { id: string; name: string; phone: string } | null;
  }) {
    return {
      ...order,
      scheduledAt: order.scheduledAt.toISOString(),
      total: order.total.toString(),
      remainingAmount: order.remainingAmount.toString(),
    };
  }
}
