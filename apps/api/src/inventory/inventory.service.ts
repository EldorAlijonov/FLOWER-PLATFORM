import { BadRequestException, Injectable } from '@nestjs/common';
import { InventoryMovementType, Prisma } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { AuditService } from '../auth/audit.service';
import { PrismaService } from '../database/prisma.service';
import type {
  AdjustInventoryInput,
  ListInventoryMovementsQuery,
  ListInventoryQuery,
} from './inventory.dto';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(user: ShopRequestUser, query: ListInventoryQuery) {
    const where: Prisma.ProductWhereInput = {
      shopId: user.shopId,
      trackStock: true,
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { sku: { contains: query.q, mode: 'insensitive' } },
              { barcode: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, products] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          id: true,
          name: true,
          sku: true,
          lowStockThreshold: true,
          inventoryBalance: {
            select: { quantityOnHand: true, quantityReserved: true, updatedAt: true },
          },
        },
      }),
    ]);
    const items = products
      .map((product) => {
        const onHand = product.inventoryBalance?.quantityOnHand ?? new Prisma.Decimal(0);
        const reserved = product.inventoryBalance?.quantityReserved ?? new Prisma.Decimal(0);
        const available = onHand.sub(reserved);
        return {
          id: product.id,
          name: product.name,
          sku: product.sku,
          lowStockThreshold: product.lowStockThreshold,
          quantityOnHand: onHand.toString(),
          quantityReserved: reserved.toString(),
          availableQuantity: available.toString(),
          lowStock:
            product.lowStockThreshold !== null &&
            available.lte(new Prisma.Decimal(product.lowStockThreshold)),
          updatedAt: product.inventoryBalance?.updatedAt.toISOString() ?? null,
        };
      })
      .filter((item) => (query.lowStock ? item.lowStock : true));

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async movements(user: ShopRequestUser, query: ListInventoryMovementsQuery) {
    const where: Prisma.InventoryMovementWhereInput = {
      shopId: user.shopId,
      productId: query.productId,
      type: query.type,
    };
    const [total, items] = await Promise.all([
      this.prisma.inventoryMovement.count({ where }),
      this.prisma.inventoryMovement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          id: true,
          productId: true,
          type: true,
          quantity: true,
          reason: true,
          referenceType: true,
          referenceId: true,
          createdAt: true,
          product: { select: { id: true, name: true, sku: true } },
          createdBy: { select: { id: true, fullName: true, login: true } },
        },
      }),
    ]);

    return {
      items: items.map((item) => ({
        ...item,
        quantity: item.quantity.toString(),
        createdAt: item.createdAt.toISOString(),
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async adjust(user: ShopRequestUser, input: AdjustInventoryInput) {
    const movement = await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: input.productId, shopId: user.shopId, status: { not: 'ARCHIVED' } },
        select: { id: true, name: true, trackStock: true },
      });
      if (!product) throw new BadRequestException({ errors: { productId: 'Mahsulot topilmadi.' } });
      if (!product.trackStock) {
        await tx.product.update({ where: { id: product.id }, data: { trackStock: true } });
      }

      const quantity = new Prisma.Decimal(input.quantity);
      const balance = await tx.inventoryBalance.upsert({
        where: { productId: product.id },
        create: {
          shopId: user.shopId,
          productId: product.id,
          quantityOnHand: new Prisma.Decimal(0),
          quantityReserved: new Prisma.Decimal(0),
        },
        update: {},
        select: { id: true, quantityOnHand: true },
      });
      const next = balance.quantityOnHand.add(quantity);
      if (next.lt(0)) {
        throw new BadRequestException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { quantity: 'Ombor qoldigi manfiy bolmasin.' },
        });
      }
      await tx.inventoryBalance.update({
        where: { id: balance.id },
        data: { quantityOnHand: next },
      });
      return tx.inventoryMovement.create({
        data: {
          shopId: user.shopId,
          productId: product.id,
          type: quantity.gt(0) ? InventoryMovementType.PURCHASE : InventoryMovementType.ADJUSTMENT,
          quantity,
          reason: input.reason,
          referenceType: 'MANUAL',
          createdById: user.id,
        },
        select: {
          id: true,
          productId: true,
          type: true,
          quantity: true,
          reason: true,
          createdAt: true,
          product: { select: { id: true, name: true, sku: true } },
        },
      });
    });

    await this.audit.record({
      action: 'INVENTORY_ADJUSTED',
      entity: 'INVENTORY',
      entityId: movement.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { productId: movement.productId, quantity: movement.quantity.toString() },
    });

    return {
      ...movement,
      quantity: movement.quantity.toString(),
      createdAt: movement.createdAt.toISOString(),
    };
  }
}
