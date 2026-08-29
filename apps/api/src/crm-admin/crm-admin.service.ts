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

    const [
      todayOrders,
      preparingOrders,
      readyOrders,
      upcomingOrders,
      todaySales,
      todayPayments,
      totalDebt,
      todayExpenses,
      lowStockProducts,
      recentSales,
      importantNotifications,
    ] = await Promise.all([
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
      this.prisma.sale.aggregate({
        where: { shopId, status: 'COMPLETED', createdAt: { gte: startOfToday, lte: endOfToday } },
        _sum: { total: true },
        _count: { id: true },
        _avg: { total: true },
      }),
      this.prisma.payment.aggregate({
        where: { shopId, status: 'COMPLETED', createdAt: { gte: startOfToday, lte: endOfToday } },
        _sum: { amount: true },
      }),
      this.prisma.debt.aggregate({
        where: { shopId, status: { in: ['OPEN', 'PARTIALLY_PAID'] } },
        _sum: { remainingAmount: true },
      }),
      this.prisma.expense.aggregate({
        where: { shopId, status: 'ACTIVE', expenseDate: { gte: startOfToday, lte: endOfToday } },
        _sum: { amount: true },
      }),
      this.prisma.product.findMany({
        where: {
          shopId,
          trackStock: true,
          lowStockThreshold: { not: null },
          inventoryBalance: { isNot: null },
        },
        orderBy: { name: 'asc' },
        take: 10,
        select: {
          id: true,
          name: true,
          lowStockThreshold: true,
          inventoryBalance: { select: { quantityOnHand: true, quantityReserved: true } },
        },
      }),
      this.prisma.sale.findMany({
        where: { shopId, status: 'COMPLETED' },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          total: true,
          paidAmount: true,
          debtAmount: true,
          createdAt: true,
          customer: { select: { id: true, name: true, phone: true } },
        },
      }),
      this.prisma.shopNotification.findMany({
        where: { shopId, isRead: false, isArchived: false },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    const lowStock = lowStockProducts
      .map((product) => {
        const onHand = product.inventoryBalance?.quantityOnHand ?? { toString: () => '0', sub: () => null };
        const reserved = product.inventoryBalance?.quantityReserved ?? { toString: () => '0' };
        const available =
          product.inventoryBalance?.quantityOnHand.sub(product.inventoryBalance.quantityReserved) ?? null;
        return {
          id: product.id,
          name: product.name,
          lowStockThreshold: product.lowStockThreshold,
          quantityOnHand: onHand.toString(),
          quantityReserved: reserved.toString(),
          availableQuantity: available?.toString() ?? '0',
        };
      })
      .filter((product) =>
        product.lowStockThreshold === null
          ? false
          : Number(product.availableQuantity) <= product.lowStockThreshold,
      );

    return {
      shop: {
        id: shopId,
        name: user.shopName,
        status: user.shopStatus ?? 'ACTIVE',
      },
      metrics: {
        todaySales: Number(todaySales._sum.total ?? 0),
        todayRevenue: Number(todayPayments._sum.amount ?? 0),
        todayOrders: todayOrders.length,
        newOrders: todayOrders.filter((order) => order.status === 'NEW').length,
        preparingOrders,
        readyOrders,
        totalDebt: Number(totalDebt._sum.remainingAmount ?? 0),
        todayExpenses: Number(todayExpenses._sum.amount ?? 0),
        lowStockProducts: lowStock.length,
        averageSale: Number(todaySales._avg.total ?? 0),
      },
      blocks: {
        todayOrders: todayOrders.map((order) => this.serializeDashboardOrder(order)),
        upcomingOrders: upcomingOrders.map((order) => this.serializeDashboardOrder(order)),
        indebtedCustomers: [],
        lowStockProducts: lowStock,
        recentSales: recentSales.map((sale) => ({
          ...sale,
          total: sale.total.toString(),
          paidAmount: sale.paidAmount.toString(),
          debtAmount: sale.debtAmount.toString(),
          createdAt: sale.createdAt.toISOString(),
        })),
        importantNotifications: importantNotifications.map((notification) => ({
          ...notification,
          createdAt: notification.createdAt.toISOString(),
          readAt: notification.readAt?.toISOString() ?? null,
        })),
      },
    };
  }

  async listNotifications(user: ShopRequestUser) {
    const items = await this.prisma.shopNotification.findMany({
      where: { shopId: user.shopId, isArchived: false },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return {
      items: items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
        readAt: item.readAt?.toISOString() ?? null,
      })),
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

  async getUnreadNotificationCount(user: ShopRequestUser) {
    const count = await this.prisma.shopNotification.count({
      where: { shopId: user.shopId, isRead: false, isArchived: false },
    });
    return { count, shopId: user.shopId };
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
