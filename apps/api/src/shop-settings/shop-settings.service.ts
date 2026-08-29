import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { AuditService } from '../auth/audit.service';
import { PrismaService } from '../database/prisma.service';
import type { UpdateShopSettingsInput } from './shop-settings.dto';

@Injectable()
export class ShopSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get(user: ShopRequestUser) {
    const shop = await this.prisma.shop.findUniqueOrThrow({
      where: { id: user.shopId },
      select: {
        id: true,
        name: true,
        ownerName: true,
        phone: true,
        address: true,
        logoUrl: true,
        workingHours: true,
        plan: true,
        status: true,
        subscriptionStatus: true,
        subscriptionEndAt: true,
        updatedAt: true,
      },
    });

    return {
      ...shop,
      subscriptionEndAt: shop.subscriptionEndAt?.toISOString() ?? null,
      updatedAt: shop.updatedAt.toISOString(),
    };
  }

  async update(user: ShopRequestUser, input: UpdateShopSettingsInput) {
    const shop = await this.prisma.shop.update({
      where: { id: user.shopId },
      data: {
        name: input.name,
        phone: input.phone,
        address: input.address,
        logoUrl: input.logoUrl,
        workingHours:
          input.workingHours === undefined
            ? undefined
            : ((input.workingHours ?? Prisma.JsonNull) as Prisma.InputJsonValue),
      },
      select: {
        id: true,
        name: true,
        ownerName: true,
        phone: true,
        address: true,
        logoUrl: true,
        workingHours: true,
        plan: true,
        status: true,
        subscriptionStatus: true,
        subscriptionEndAt: true,
        updatedAt: true,
      },
    });

    await this.audit.record({
      action: 'SETTINGS_UPDATED',
      entity: 'SHOP_SETTINGS',
      entityId: user.shopId,
      shopId: user.shopId,
      userId: user.id,
      metadata: { fields: Object.keys(input) },
    });

    return {
      ...shop,
      subscriptionEndAt: shop.subscriptionEndAt?.toISOString() ?? null,
      updatedAt: shop.updatedAt.toISOString(),
    };
  }
}
