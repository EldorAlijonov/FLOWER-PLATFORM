import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationCategory, NotificationType, Prisma } from '@prisma/client';
import { Observable } from 'rxjs';
import { PrismaService } from '../database/prisma.service';
import type { ListNotificationsQuery } from './notifications.dto';

type CreateNotificationInput = {
  platformUserId: string;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  message: string;
  shopId?: string;
  actionUrl?: string;
  actionLabel?: string;
  isImportant?: boolean;
  eventKey?: string;
  metadata?: Record<string, unknown>;
};

type CreateForPlatformAdminsInput = Omit<CreateNotificationInput, 'platformUserId'>;

const criticalCategories = new Set<NotificationCategory>(['SECURITY', 'SYSTEM']);
const preferenceCategories: NotificationCategory[] = [
  'SHOP',
  'SUBSCRIPTION',
  'SECURITY',
  'SYSTEM',
  'USER',
  'PAYMENT',
];

@Injectable()
export class NotificationsService {
  private readonly listeners = new Map<string, Set<(notification: unknown) => void>>();

  constructor(private readonly prisma: PrismaService) {}

  stream(platformUserId: string) {
    return new Observable<{ type: string; data: unknown }>((subscriber) => {
      const emit = (notification: unknown) => {
        subscriber.next({ type: 'notification', data: notification });
      };
      const listeners = this.listeners.get(platformUserId) ?? new Set();
      listeners.add(emit);
      this.listeners.set(platformUserId, listeners);
      subscriber.next({ type: 'connected', data: { ok: true } });

      return () => {
        listeners.delete(emit);
        if (listeners.size === 0) {
          this.listeners.delete(platformUserId);
        }
      };
    });
  }

  async list(platformUserId: string, query: ListNotificationsQuery) {
    const where = this.listWhere(platformUserId, query);
    const [total, items] = await Promise.all([
      this.prisma.notification.count({ where }),
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: this.notificationSelect(),
      }),
    ]);

    return {
      items: items.map((item) => this.serialize(item)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async unreadCount(platformUserId: string) {
    const count = await this.prisma.notification.count({
      where: { platformUserId, isRead: false, isArchived: false },
    });

    return { count };
  }

  async markRead(platformUserId: string, id: string) {
    return this.updateOwned(platformUserId, id, {
      isRead: true,
      readAt: new Date(),
    });
  }

  async markUnread(platformUserId: string, id: string) {
    return this.updateOwned(platformUserId, id, {
      isRead: false,
      readAt: null,
    });
  }

  async setImportant(platformUserId: string, id: string, isImportant?: boolean) {
    const current = await this.findOwned(platformUserId, id);

    return this.updateOwned(platformUserId, id, {
      isImportant: isImportant ?? !current.isImportant,
    });
  }

  async archive(platformUserId: string, id: string) {
    return this.updateOwned(platformUserId, id, {
      isArchived: true,
      archivedAt: new Date(),
    });
  }

  async delete(platformUserId: string, id: string) {
    await this.findOwned(platformUserId, id);
    await this.prisma.notification.delete({ where: { id } });
    return { ok: true };
  }

  async clear(platformUserId: string) {
    const result = await this.prisma.notification.deleteMany({ where: { platformUserId } });
    return { ok: true, deleted: result.count };
  }

  async markAllRead(platformUserId: string) {
    await this.prisma.notification.updateMany({
      where: { platformUserId, isRead: false, isArchived: false },
      data: { isRead: true, readAt: new Date() },
    });

    return { ok: true };
  }

  async listPreferences(platformUserId: string) {
    await this.ensureDefaultPreferences(platformUserId);
    const preferences = await this.prisma.notificationPreference.findMany({
      where: { platformUserId },
      orderBy: { category: 'asc' },
      select: {
        id: true,
        category: true,
        enabled: true,
        updatedAt: true,
      },
    });

    return {
      items: preferenceCategories.map((category) => {
        const item = preferences.find((preference) => preference.category === category);
        return {
          id: item?.id ?? '',
          category,
          enabled: criticalCategories.has(category) ? true : (item?.enabled ?? true),
          locked: criticalCategories.has(category),
          updatedAt: item?.updatedAt.toISOString() ?? null,
        };
      }),
    };
  }

  async updatePreference(
    platformUserId: string,
    category: NotificationCategory,
    enabled: boolean,
  ) {
    const nextEnabled = criticalCategories.has(category) ? true : enabled;
    const preference = await this.prisma.notificationPreference.upsert({
      where: { platformUserId_category: { platformUserId, category } },
      create: { platformUserId, category, enabled: nextEnabled },
      update: { enabled: nextEnabled },
      select: {
        id: true,
        category: true,
        enabled: true,
        updatedAt: true,
      },
    });

    return {
      ...preference,
      locked: criticalCategories.has(category),
      updatedAt: preference.updatedAt.toISOString(),
    };
  }

  async create(input: CreateNotificationInput) {
    const enabled = await this.isEnabled(input.platformUserId, input.category);

    if (!enabled) {
      return null;
    }

    const data = this.createData(input);

    if (input.eventKey) {
      const existing = await this.prisma.notification.findUnique({
        where: { eventKey: input.eventKey },
        select: this.notificationSelect(),
      });

      if (existing) {
        return this.serialize(existing);
      }
    }

    const notification = await this.prisma.notification.create({
      data,
      select: this.notificationSelect(),
    });
    const serialized = this.serialize(notification);
    this.emit(input.platformUserId, serialized);

    return serialized;
  }

  async createForPlatformAdmins(input: CreateForPlatformAdminsInput) {
    const users = await this.prisma.platformUser.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true },
    });

    const notifications = await Promise.all(
      users.map((user) =>
        this.create({
          ...input,
          platformUserId: user.id,
          eventKey: input.eventKey ? `${input.eventKey}:${user.id}` : undefined,
        }),
      ),
    );

    return notifications.filter(Boolean);
  }

  private async ensureDefaultPreferences(platformUserId: string) {
    await Promise.all(
      preferenceCategories.map((category) =>
        this.prisma.notificationPreference.upsert({
          where: { platformUserId_category: { platformUserId, category } },
          create: {
            platformUserId,
            category,
            enabled: true,
          },
          update: {},
        }),
      ),
    );
  }

  private async isEnabled(platformUserId: string, category: NotificationCategory) {
    if (criticalCategories.has(category)) {
      return true;
    }

    const preference = await this.prisma.notificationPreference.findUnique({
      where: { platformUserId_category: { platformUserId, category } },
      select: { enabled: true },
    });

    return preference?.enabled ?? true;
  }

  private emit(platformUserId: string, notification: unknown) {
    const listeners = this.listeners.get(platformUserId);

    if (!listeners) {
      return;
    }

    for (const listener of listeners) {
      listener(notification);
    }
  }

  private async findOwned(platformUserId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, platformUserId },
      select: { id: true, isImportant: true },
    });

    if (!notification) {
      throw new NotFoundException({ message: 'Bildirishnoma topilmadi.' });
    }

    return notification;
  }

  private async updateOwned(
    platformUserId: string,
    id: string,
    data: Prisma.NotificationUpdateInput,
  ) {
    await this.findOwned(platformUserId, id);
    const notification = await this.prisma.notification.update({
      where: { id },
      data,
      select: this.notificationSelect(),
    });

    return this.serialize(notification);
  }

  private createData(input: CreateNotificationInput): Prisma.NotificationCreateInput {
    return {
      platformUser: { connect: { id: input.platformUserId } },
      shop: input.shopId ? { connect: { id: input.shopId } } : undefined,
      type: input.type,
      category: input.category,
      title: input.title,
      message: input.message,
      actionUrl: input.actionUrl,
      actionLabel: input.actionLabel,
      isImportant: input.isImportant ?? false,
      eventKey: input.eventKey,
      metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
    };
  }

  private listWhere(
    platformUserId: string,
    query: ListNotificationsQuery,
  ): Prisma.NotificationWhereInput {
    const filters: Prisma.NotificationWhereInput[] = [{ platformUserId }];

    if (query.status === 'archived') {
      filters.push({ isArchived: true });
    } else {
      filters.push({ isArchived: false });
    }

    if (query.status === 'unread') {
      filters.push({ isRead: false });
    }

    if (query.status === 'read') {
      filters.push({ isRead: true });
    }

    if (query.status === 'important') {
      filters.push({ isImportant: true });
    }

    if (query.type) {
      filters.push({ type: query.type });
    }

    if (query.category) {
      filters.push({ category: query.category });
    }

    if (query.q) {
      filters.push({
        OR: [
          { title: { contains: query.q, mode: 'insensitive' } },
          { message: { contains: query.q, mode: 'insensitive' } },
          { shop: { name: { contains: query.q, mode: 'insensitive' } } },
        ],
      });
    }

    return { AND: filters };
  }

  private notificationSelect() {
    return {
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
    } satisfies Prisma.NotificationSelect;
  }

  private serialize(notification: {
    id: string;
    type: NotificationType;
    category: NotificationCategory;
    title: string;
    message: string;
    actionUrl: string | null;
    actionLabel: string | null;
    isRead: boolean;
    isImportant: boolean;
    isArchived: boolean;
    createdAt: Date;
    readAt: Date | null;
    archivedAt: Date | null;
    metadata: Prisma.JsonValue | null;
    shop: { id: string; name: string } | null;
  }) {
    return {
      ...notification,
      createdAt: notification.createdAt.toISOString(),
      readAt: notification.readAt?.toISOString() ?? null,
      archivedAt: notification.archivedAt?.toISOString() ?? null,
      shop: notification.shop,
    };
  }
}
