import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DebtStatus, InventoryMovementType, Prisma, ProductStatus } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { AuditService } from '../auth/audit.service';
import { PrismaService } from '../database/prisma.service';
import type { CreateSaleInput, ListSalesQuery } from './sales.dto';

type Tx = Prisma.TransactionClient;

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(user: ShopRequestUser, query: ListSalesQuery) {
    const where = this.saleWhere(user.shopId, query);
    const [total, items] = await Promise.all([
      this.prisma.sale.count({ where }),
      this.prisma.sale.findMany({
        where,
        orderBy: this.saleOrderBy(query.sort),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: this.saleSelect(false),
      }),
    ]);

    return {
      items: items.map((sale) => this.serializeSale(sale)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async get(user: ShopRequestUser, id: string) {
    const sale = await this.prisma.sale.findFirst({
      where: { id, shopId: user.shopId },
      select: this.saleSelect(true),
    });

    if (!sale) throw new NotFoundException({ message: 'Savdo topilmadi.' });

    return this.serializeSale(sale);
  }

  async create(user: ShopRequestUser, input: CreateSaleInput) {
    const sale = await this.prisma.$transaction(async (tx) => {
      if (input.customerId) await this.assertCustomer(tx, user.shopId, input.customerId);

      const saleItems = await this.buildItems(tx, user.shopId, input.items);
      const subtotal = saleItems
        .reduce((sum, item) => sum.add(item.data.lineTotal), new Prisma.Decimal(0))
        .toDecimalPlaces(2);
      const discount = new Prisma.Decimal(input.discount);

      if (discount.gt(subtotal)) {
        throw new BadRequestException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { discount: 'Chegirma savdo summasidan katta bolmasin.' },
        });
      }

      const total = subtotal.sub(discount).toDecimalPlaces(2);
      const paidAmount = new Prisma.Decimal(input.paidAmount).toDecimalPlaces(2);

      if (paidAmount.gt(total)) {
        throw new BadRequestException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { paidAmount: "To'lov savdo summasidan katta bolmasin." },
        });
      }

      const debtAmount = total.sub(paidAmount).toDecimalPlaces(2);
      if (debtAmount.gt(0) && !input.customerId) {
        throw new BadRequestException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { customerId: 'Qarz savdo uchun mijoz tanlang.' },
        });
      }

      await this.applyInventoryForSale(tx, user, saleItems);

      const createdSale = await tx.sale.create({
        data: {
          shopId: user.shopId,
          customerId: input.customerId ?? null,
          userId: user.id,
          subtotal,
          discount,
          total,
          paidAmount,
          debtAmount,
          paymentMethod: input.paymentMethod,
          note: input.note,
          items: { create: saleItems.map((item) => item.data) },
        },
        select: this.saleSelect(true),
      });

      if (paidAmount.gt(0)) {
        await tx.payment.create({
          data: {
            shopId: user.shopId,
            customerId: input.customerId ?? null,
            saleId: createdSale.id,
            amount: paidAmount,
            method: input.paymentMethod,
            createdById: user.id,
          },
        });
      }

      if (debtAmount.gt(0) && input.customerId) {
        await tx.debt.create({
          data: {
            shopId: user.shopId,
            customerId: input.customerId,
            saleId: createdSale.id,
            originalAmount: debtAmount,
            remainingAmount: debtAmount,
            status: DebtStatus.OPEN,
            dueDate: input.dueDate ? new Date(input.dueDate) : null,
            note: input.note,
          },
        });
      }

      return createdSale;
    });

    await this.audit.record({
      action: 'SALE_CREATED',
      entity: 'SALE',
      entityId: sale.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { total: sale.total.toString(), paidAmount: sale.paidAmount.toString() },
    });

    if (new Prisma.Decimal(sale.paidAmount.toString()).gt(0)) {
      await this.audit.record({
        action: 'PAYMENT_CREATED',
        entity: 'PAYMENT',
        shopId: user.shopId,
        userId: user.id,
        metadata: { saleId: sale.id, amount: sale.paidAmount.toString() },
      });
    }

    if (new Prisma.Decimal(sale.debtAmount.toString()).gt(0)) {
      await this.audit.record({
        action: 'DEBT_CREATED',
        entity: 'DEBT',
        shopId: user.shopId,
        userId: user.id,
        metadata: { saleId: sale.id, amount: sale.debtAmount.toString() },
      });
    }

    return this.serializeSale(sale);
  }

  private async assertCustomer(tx: Tx, shopId: string, customerId: string) {
    const customer = await tx.customer.findFirst({
      where: { id: customerId, shopId, status: 'ACTIVE' },
      select: { id: true },
    });

    if (!customer) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: { customerId: 'Mijoz topilmadi yoki faol emas.' },
      });
    }
  }

  private async buildItems(tx: Tx, shopId: string, items: CreateSaleInput['items']) {
    const productIds = [...new Set(items.map((item) => item.productId))];
    const products = await tx.product.findMany({
      where: { id: { in: productIds }, shopId, status: ProductStatus.ACTIVE },
      select: {
        id: true,
        name: true,
        salePrice: true,
        costPrice: true,
        trackStock: true,
        lowStockThreshold: true,
      },
    });
    const byId = new Map(products.map((product) => [product.id, product]));

    return items.map((item, index) => {
      const product = byId.get(item.productId);
      if (!product) {
        throw new BadRequestException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { items: `${index + 1}-mahsulot topilmadi yoki faol emas.` },
        });
      }

      const quantity = new Prisma.Decimal(item.quantity);
      const unitPrice = new Prisma.Decimal(item.unitPrice ?? product.salePrice);

      return {
        product,
        quantity,
        data: {
          productId: product.id,
          productNameSnapshot: product.name,
          quantity,
          unitPrice,
          costPriceSnapshot: product.costPrice,
          lineTotal: quantity.mul(unitPrice).toDecimalPlaces(2),
        },
      };
    });
  }

  private async applyInventoryForSale(
    tx: Tx,
    user: ShopRequestUser,
    items: Awaited<ReturnType<SalesService['buildItems']>>,
  ) {
    for (const item of items) {
      if (!item.product.trackStock) continue;

      const balance = await tx.inventoryBalance.upsert({
        where: { productId: item.product.id },
        create: {
          shopId: user.shopId,
          productId: item.product.id,
          quantityOnHand: new Prisma.Decimal(0),
          quantityReserved: new Prisma.Decimal(0),
        },
        update: {},
        select: { id: true, quantityOnHand: true },
      });

      if (balance.quantityOnHand.lt(item.quantity)) {
        throw new BadRequestException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { items: `${item.product.name} omborda yetarli emas.` },
        });
      }

      const nextQuantity = balance.quantityOnHand.sub(item.quantity);
      await tx.inventoryBalance.update({
        where: { id: balance.id },
        data: { quantityOnHand: nextQuantity },
      });
      await tx.inventoryMovement.create({
        data: {
          shopId: user.shopId,
          productId: item.product.id,
          type: InventoryMovementType.SALE,
          quantity: item.quantity.neg(),
          reason: 'POS sale',
          referenceType: 'SALE',
          createdById: user.id,
        },
      });

      if (
        item.product.lowStockThreshold !== null &&
        nextQuantity.lte(new Prisma.Decimal(item.product.lowStockThreshold))
      ) {
        await tx.shopNotification.create({
          data: {
            shopId: user.shopId,
            event: 'LOW_STOCK',
            type: 'WARNING',
            title: 'Mahsulot kamaydi',
            message: `${item.product.name} omborda ${nextQuantity.toString()} qoldi.`,
            metadata: { productId: item.product.id, quantityOnHand: nextQuantity.toString() },
          },
        });
      }
    }
  }

  private saleWhere(shopId: string, query: ListSalesQuery): Prisma.SaleWhereInput {
    const filters: Prisma.SaleWhereInput[] = [{ shopId }];
    if (query.status) filters.push({ status: query.status });
    if (query.customerId) filters.push({ customerId: query.customerId });
    if (query.from || query.to) {
      filters.push({
        createdAt: {
          gte: query.from ? new Date(query.from) : undefined,
          lte: query.to ? endOfDay(query.to) : undefined,
        },
      });
    }
    if (query.q) {
      filters.push({
        OR: [
          { customer: { name: { contains: query.q, mode: 'insensitive' } } },
          { customer: { phone: { contains: query.q, mode: 'insensitive' } } },
          { items: { some: { productNameSnapshot: { contains: query.q, mode: 'insensitive' } } } },
        ],
      });
    }
    return { AND: filters };
  }

  private saleOrderBy(sort: ListSalesQuery['sort']): Prisma.SaleOrderByWithRelationInput[] {
    if (sort === 'oldest') return [{ createdAt: 'asc' }];
    if (sort === 'total_asc') return [{ total: 'asc' }];
    if (sort === 'total_desc') return [{ total: 'desc' }];
    return [{ createdAt: 'desc' }];
  }

  private saleSelect(includeItems: boolean) {
    return {
      id: true,
      shopId: true,
      customerId: true,
      userId: true,
      status: true,
      subtotal: true,
      discount: true,
      total: true,
      paidAmount: true,
      debtAmount: true,
      paymentMethod: true,
      note: true,
      cancelledAt: true,
      createdAt: true,
      updatedAt: true,
      customer: { select: { id: true, name: true, phone: true } },
      user: { select: { id: true, fullName: true, login: true } },
      items: includeItems
        ? {
            select: {
              id: true,
              productId: true,
              productNameSnapshot: true,
              quantity: true,
              unitPrice: true,
              costPriceSnapshot: true,
              lineTotal: true,
            },
          }
        : false,
    } satisfies Prisma.SaleSelect;
  }

  private serializeSale(sale: Record<string, unknown>) {
    return serializeDecimals(sale, [
      'subtotal',
      'discount',
      'total',
      'paidAmount',
      'debtAmount',
      'quantity',
      'unitPrice',
      'costPriceSnapshot',
      'lineTotal',
    ]);
  }
}

function serializeDecimals(value: unknown, decimalKeys: string[]): unknown {
  if (Array.isArray(value)) return value.map((item) => serializeDecimals(item, decimalKeys));
  if (!value || typeof value !== 'object') return value;

  const source = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};

  for (const [key, item] of Object.entries(source)) {
    if (item instanceof Date) output[key] = item.toISOString();
    else if (decimalKeys.includes(key) && item && typeof item === 'object' && 'toString' in item) {
      output[key] = String(item);
    } else output[key] = serializeDecimals(item, decimalKeys);
  }

  return output;
}

function endOfDay(value: string) {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
}
