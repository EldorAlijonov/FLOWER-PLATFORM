import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { PrismaService } from '../database/prisma.service';
import type { ListShopNotificationsQuery } from './shop-notifications.dto';

@Injectable()
export class ShopNotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: ShopRequestUser, query: ListShopNotificationsQuery) {
    const where = this.where(user.shopId, query);
    const [total, items] = await Promise.all([
      this.prisma.shopNotification.count({ where }),
      this.prisma.shopNotification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      items: items.map(serialize),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async unreadCount(user: ShopRequestUser) {
    const count = await this.prisma.shopNotification.count({
      where: { shopId: user.shopId, isRead: false, isArchived: false },
    });
    return { count, shopId: user.shopId };
  }

  async markRead(user: ShopRequestUser, id: string) {
    await this.assertOwned(user.shopId, id);
    const notification = await this.prisma.shopNotification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
    return serialize(notification);
  }

  async markAllRead(user: ShopRequestUser) {
    await this.prisma.shopNotification.updateMany({
      where: { shopId: user.shopId, isRead: false, isArchived: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { ok: true };
  }

  async archive(user: ShopRequestUser, id: string) {
    await this.assertOwned(user.shopId, id);
    const notification = await this.prisma.shopNotification.update({
      where: { id },
      data: { isArchived: true },
    });
    return serialize(notification);
  }

  private async assertOwned(shopId: string, id: string) {
    const notification = await this.prisma.shopNotification.findFirst({
      where: { id, shopId },
      select: { id: true },
    });
    if (!notification) throw new NotFoundException({ message: 'Bildirishnoma topilmadi.' });
  }

  private where(
    shopId: string,
    query: ListShopNotificationsQuery,
  ): Prisma.ShopNotificationWhereInput {
    const filters: Prisma.ShopNotificationWhereInput[] = [{ shopId }];
    if (query.event) filters.push({ event: query.event });
    if (query.status === 'archived') filters.push({ isArchived: true });
    else filters.push({ isArchived: false });
    if (query.status === 'read') filters.push({ isRead: true });
    if (query.status === 'unread') filters.push({ isRead: false });
    return { AND: filters };
  }
}

function serialize(notification: {
  createdAt: Date;
  readAt: Date | null;
} & Record<string, unknown>) {
  return {
    ...notification,
    createdAt: notification.createdAt.toISOString(),
    readAt: notification.readAt?.toISOString() ?? null,
  };
}
