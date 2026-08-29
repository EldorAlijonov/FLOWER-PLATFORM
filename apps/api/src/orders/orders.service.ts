import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CustomerStatus, OrderStatus, Prisma, ProductStatus } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { AuditService } from '../auth/audit.service';
import { PrismaService } from '../database/prisma.service';
import type { OrderCancelInput, OrderCreateInput, OrderListQuery, OrderUpdateInput } from './orders.dto';

const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
  NEW: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['OUT_FOR_DELIVERY', 'COMPLETED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'COMPLETED'],
  DELIVERED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

type Tx = Prisma.TransactionClient;
type SerializableValue = { toString(): string };
type OrderPayload = Record<string, unknown> & {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  scheduledAt: Date;
  subtotal: SerializableValue;
  discount: SerializableValue;
  deliveryFee: SerializableValue;
  total: SerializableValue;
  paidAmount: SerializableValue;
  remainingAmount: SerializableValue;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
  cancelledAt: Date | null;
  items?: OrderItemPayload[];
};
type OrderItemPayload = Record<string, unknown> & {
  quantity: SerializableValue;
  unitPrice: SerializableValue;
  costPriceSnapshot: SerializableValue | null;
  lineTotal: SerializableValue;
};
type SerializedOrder = Record<string, unknown> & {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  scheduledAt: string;
  subtotal: string;
  discount: string;
  deliveryFee: string;
  total: string;
  paidAmount: string;
  remainingAmount: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  items?: Array<Record<string, unknown>>;
  allowedTransitions: OrderStatus[];
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listOrders(user: ShopRequestUser, query: OrderListQuery) {
    const where = this.orderWhere(user.shopId, query);
    const [total, items] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        orderBy: this.orderBy(query),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: this.orderSelect(false),
      }),
    ]);

    return {
      items: items.map((item) => this.serializeOrder(item)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getOrder(user: ShopRequestUser, id: string) {
    const order = await this.findOrder(user.shopId, id, true);
    return this.serializeOrder(order);
  }

  async createOrder(user: ShopRequestUser, input: OrderCreateInput) {
    const order = await this.prisma.$transaction(async (tx) => {
      if (input.customerId) await this.assertCustomer(tx, user.shopId, input.customerId);
      const items = await this.buildItems(tx, user.shopId, input.items);
      const totals = this.calculateTotals(items, input.discount, input.paidAmount, input.deliveryFee ?? '0');
      const orderNumber = await this.nextOrderNumber(tx, user.shopId);

      return tx.order.create({
        data: {
          shopId: user.shopId,
          customerId: input.customerId ?? null,
          orderNumber,
          status: OrderStatus.NEW,
          fulfillmentType: input.fulfillmentType,
          scheduledAt: new Date(input.scheduledAt),
          deliveryAddress: input.fulfillmentType === 'DELIVERY' ? input.deliveryAddress : null,
          subtotal: totals.subtotal,
          discount: totals.discount,
          deliveryFee: totals.deliveryFee,
          total: totals.total,
          paidAmount: totals.paidAmount,
          remainingAmount: totals.remainingAmount,
          paymentStatus: totals.remainingAmount.eq(0) ? 'PAID' : totals.paidAmount.gt(0) ? 'PARTIALLY_PAID' : 'UNPAID',
          note: input.note,
          createdByUserId: user.id,
          items: { create: items.map((item) => item.data) },
        },
        select: this.orderSelect(true),
      });
    });

    await this.audit.record({
      action: 'ORDER_CREATED',
      entity: 'ORDER',
      entityId: order.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { orderNumber: order.orderNumber, total: order.total.toString() },
    });

    return this.serializeOrder(order);
  }

  async updateOrder(user: ShopRequestUser, id: string, input: OrderUpdateInput) {
    const order = await this.prisma.$transaction(async (tx) => {
      const existing = await this.findOrderInTx(tx, user.shopId, id, true);
      this.assertEditable(existing.status as OrderStatus, input);

      if (input.customerId) await this.assertCustomer(tx, user.shopId, input.customerId);
      const nextFulfillment = input.fulfillmentType ?? existing.fulfillmentType;
      const nextDeliveryAddress =
        nextFulfillment === 'DELIVERY'
          ? (input.deliveryAddress ?? existing.deliveryAddress)
          : null;

      if (nextFulfillment === 'DELIVERY' && !nextDeliveryAddress) {
        throw new BadRequestException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { deliveryAddress: 'Yetkazish manzilini kiriting.' },
        });
      }

      let totals = {
        subtotal: existing.subtotal,
        discount: input.discount === undefined ? existing.discount : new Prisma.Decimal(input.discount),
        paidAmount:
          input.paidAmount === undefined ? existing.paidAmount : new Prisma.Decimal(input.paidAmount),
        deliveryFee:
          input.deliveryFee === undefined ? existing.deliveryFee : new Prisma.Decimal(input.deliveryFee),
      };
      let itemWrites: Prisma.OrderItemCreateManyOrderInput[] | undefined;

      if (input.items) {
        const items = await this.buildItems(tx, user.shopId, input.items);
        const calculated = this.calculateTotals(
          items,
          totals.discount.toString(),
          totals.paidAmount.toString(),
          totals.deliveryFee.toString(),
        );
        totals = {
          subtotal: calculated.subtotal,
          discount: calculated.discount,
          paidAmount: calculated.paidAmount,
          deliveryFee: calculated.deliveryFee,
        };
        itemWrites = items.map((item) => item.data);
      }

      const money = this.finalizeMoney(
        totals.subtotal,
        totals.discount,
        totals.paidAmount,
        totals.deliveryFee,
      );

      if (itemWrites) {
        await tx.orderItem.deleteMany({ where: { orderId: id } });
      }

      return tx.order.update({
        where: { id },
        data: {
          customerId: input.customerId === undefined ? undefined : (input.customerId ?? null),
          fulfillmentType: input.fulfillmentType,
          scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined,
          deliveryAddress:
            input.fulfillmentType || input.deliveryAddress !== undefined ? nextDeliveryAddress : undefined,
          discount: money.discount,
          deliveryFee: money.deliveryFee,
          paidAmount: money.paidAmount,
          subtotal: money.subtotal,
          total: money.total,
          remainingAmount: money.remainingAmount,
          paymentStatus:
            money.remainingAmount.eq(0)
              ? 'PAID'
              : money.paidAmount.gt(0)
                ? 'PARTIALLY_PAID'
                : 'UNPAID',
          note: input.note,
          items: itemWrites ? { create: itemWrites } : undefined,
        },
        select: this.orderSelect(true),
      });
    });

    await this.audit.record({
      action: 'ORDER_UPDATED',
      entity: 'ORDER',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { orderNumber: order.orderNumber },
    });

    return this.serializeOrder(order);
  }

  async changeStatus(user: ShopRequestUser, id: string, status: OrderStatus) {
    const order = await this.prisma.$transaction(async (tx) => {
      const existing = await this.findOrderInTx(tx, user.shopId, id, false);
      this.assertTransition(existing.status as OrderStatus, status);
      const now = new Date();

      return tx.order.update({
        where: { id },
        data: {
          status,
          completedAt: status === OrderStatus.COMPLETED ? now : undefined,
          cancelledAt: status === OrderStatus.CANCELLED ? now : undefined,
        },
        select: this.orderSelect(true),
      });
    });

    await this.audit.record({
      action: 'ORDER_STATUS_CHANGED',
      entity: 'ORDER',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { orderNumber: order.orderNumber, status: order.status },
    });

    return this.serializeOrder(order);
  }

  async cancelOrder(user: ShopRequestUser, id: string, input: OrderCancelInput) {
    const order = await this.prisma.$transaction(async (tx) => {
      const existing = await this.findOrderInTx(tx, user.shopId, id, false);
      this.assertTransition(existing.status as OrderStatus, OrderStatus.CANCELLED);

      return tx.order.update({
        where: { id },
        data: {
          status: OrderStatus.CANCELLED,
          cancelReason: input.reason,
          cancelledAt: new Date(),
        },
        select: this.orderSelect(true),
      });
    });

    await this.audit.record({
      action: 'ORDER_CANCELLED',
      entity: 'ORDER',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { orderNumber: order.orderNumber },
    });

    return this.serializeOrder(order);
  }

  private async nextOrderNumber(tx: Tx, shopId: string) {
    const counter = await tx.orderNumberCounter.upsert({
      where: { shopId },
      create: { shopId, nextValue: 2 },
      update: { nextValue: { increment: 1 } },
      select: { nextValue: true },
    });
    const value = counter.nextValue - 1;
    return `ORD-${String(value).padStart(6, '0')}`;
  }

  private async assertCustomer(tx: Tx, shopId: string, customerId: string) {
    const customer = await tx.customer.findFirst({
      where: { id: customerId, shopId, status: CustomerStatus.ACTIVE },
      select: { id: true },
    });
    if (!customer) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: { customerId: 'Mijoz topilmadi yoki faol emas.' },
      });
    }
  }

  private async buildItems(tx: Tx, shopId: string, items: OrderCreateInput['items']) {
    const productIds = [...new Set(items.map((item) => item.productId).filter(Boolean) as string[])];
    const products = productIds.length
      ? await tx.product.findMany({
          where: { id: { in: productIds }, shopId, status: ProductStatus.ACTIVE },
          select: { id: true, name: true, salePrice: true, costPrice: true },
        })
      : [];
    const byId = new Map(products.map((product) => [product.id, product]));

    return items.map((item, index) => {
      const product = item.productId ? byId.get(item.productId) : null;
      if (item.productId && !product) {
        throw new BadRequestException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { items: `${index + 1}-mahsulot topilmadi yoki faol emas.` },
        });
      }
      if (!product && !item.productNameSnapshot) {
        throw new BadRequestException({
          message: "Ma'lumotlarni tekshiring.",
          errors: { items: `${index + 1}-mahsulot nomini kiriting.` },
        });
      }

      const quantity = new Prisma.Decimal(item.quantity);
      const unitPrice = new Prisma.Decimal(item.unitPrice ?? product?.salePrice ?? 0);
      const lineTotal = quantity.mul(unitPrice).toDecimalPlaces(2);

      return {
        data: {
          productId: product?.id ?? null,
          productNameSnapshot: product?.name ?? item.productNameSnapshot!,
          quantity,
          unitPrice,
          costPriceSnapshot: product?.costPrice ?? null,
          lineTotal,
          note: item.note,
        },
      };
    });
  }

  private calculateTotals(
    items: Array<{ data: { lineTotal: Prisma.Decimal } }>,
    discountInput: string,
    paidInput: string,
    deliveryFeeInput = '0',
  ) {
    const subtotal = items
      .reduce((sum, item) => sum.add(item.data.lineTotal), new Prisma.Decimal(0))
      .toDecimalPlaces(2);
    return this.finalizeMoney(
      subtotal,
      new Prisma.Decimal(discountInput),
      new Prisma.Decimal(paidInput),
      new Prisma.Decimal(deliveryFeeInput),
    );
  }

  private finalizeMoney(
    subtotal: Prisma.Decimal,
    discount: Prisma.Decimal,
    paidAmount: Prisma.Decimal,
    deliveryFee: Prisma.Decimal,
  ) {
    if (discount.gt(subtotal)) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: { discount: 'Chegirma subtotaldan katta bolmasin.' },
      });
    }
    const total = subtotal.sub(discount).add(deliveryFee).toDecimalPlaces(2);
    if (paidAmount.gt(total)) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: { paidAmount: "Oldindan to'lov totaldan katta bolmasin." },
      });
    }
    return {
      subtotal,
      discount,
      deliveryFee,
      total,
      paidAmount,
      remainingAmount: total.sub(paidAmount).toDecimalPlaces(2),
    };
  }

  private assertTransition(from: OrderStatus, to: OrderStatus) {
    if (!allowedTransitions[from].includes(to)) {
      throw new ConflictException({
        message: `Invalid status transition: ${from} -> ${to}`,
        errors: { status: 'Bu statusga otkazib bolmaydi.' },
      });
    }
  }

  private assertEditable(status: OrderStatus, input: OrderUpdateInput) {
    if (['READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED'].includes(status)) {
      throw new ConflictException({ message: 'Bu statusdagi buyurtmani tahrirlab bolmaydi.' });
    }
    if (status === 'PREPARING' && (input.items || input.customerId !== undefined)) {
      throw new ConflictException({
        message: 'Tayyorlanayotgan buyurtmada tarkib yoki mijozni ozgartirib bolmaydi.',
      });
    }
  }

  private async findOrder(shopId: string, id: string, includeItems: boolean) {
    return this.findOrderInTx(this.prisma as unknown as Tx, shopId, id, includeItems);
  }

  private async findOrderInTx(tx: Tx, shopId: string, id: string, includeItems: boolean) {
    const order = await tx.order.findFirst({
      where: { id, shopId },
      select: this.orderSelect(includeItems),
    });
    if (!order) throw new NotFoundException({ message: 'Buyurtma topilmadi.' });
    return order;
  }

  private orderWhere(shopId: string, query: OrderListQuery): Prisma.OrderWhereInput {
    const filters: Prisma.OrderWhereInput[] = [{ shopId }];
    if (query.status) filters.push({ status: query.status });
    if (query.customerId) filters.push({ customerId: query.customerId });
    if (query.fulfillmentType) filters.push({ fulfillmentType: query.fulfillmentType });
    if (query.from || query.to) {
      filters.push({
        scheduledAt: {
          gte: query.from ? new Date(query.from) : undefined,
          lte: query.to ? new Date(query.to) : undefined,
        },
      });
    }
    if (query.q) {
      filters.push({
        OR: [
          { orderNumber: { contains: query.q, mode: 'insensitive' } },
          { customer: { name: { contains: query.q, mode: 'insensitive' } } },
          { customer: { phone: { contains: query.q, mode: 'insensitive' } } },
        ],
      });
    }
    return { AND: filters };
  }

  private orderBy(query: OrderListQuery): Prisma.OrderOrderByWithRelationInput[] {
    const direction = query.sortOrder;
    if (query.sortBy === 'orderNumber') return [{ orderNumber: direction }];
    if (query.sortBy === 'createdAt') return [{ createdAt: direction }];
    if (query.sortBy === 'total') return [{ total: direction }];
    return [{ scheduledAt: direction }];
  }

  private orderSelect(includeItems: boolean) {
    return {
      id: true,
      shopId: true,
      customerId: true,
      orderNumber: true,
      source: true,
      status: true,
      paymentStatus: true,
      fulfillmentType: true,
      scheduledAt: true,
      deliveryAddress: true,
      subtotal: true,
      discount: true,
      deliveryFee: true,
      total: true,
      paidAmount: true,
      remainingAmount: true,
      note: true,
      cancelReason: true,
      createdByUserId: true,
      createdAt: true,
      updatedAt: true,
      completedAt: true,
      cancelledAt: true,
      customer: { select: { id: true, name: true, phone: true } },
      createdBy: { select: { id: true, fullName: true, login: true } },
      items: includeItems
        ? {
            orderBy: { id: 'asc' },
            select: {
              id: true,
              productId: true,
              productNameSnapshot: true,
              quantity: true,
              unitPrice: true,
              costPriceSnapshot: true,
              lineTotal: true,
              note: true,
            },
          }
        : false,
    } satisfies Prisma.OrderSelect;
  }

  private serializeOrder(order: OrderPayload): SerializedOrder {
    return {
      ...order,
      scheduledAt: order.scheduledAt.toISOString(),
      subtotal: order.subtotal.toString(),
      discount: order.discount.toString(),
      deliveryFee: order.deliveryFee.toString(),
      total: order.total.toString(),
      paidAmount: order.paidAmount.toString(),
      remainingAmount: order.remainingAmount.toString(),
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      completedAt: order.completedAt?.toISOString() ?? null,
      cancelledAt: order.cancelledAt?.toISOString() ?? null,
      items: order.items?.map((item) => ({
        ...item,
        quantity: item.quantity.toString(),
        unitPrice: item.unitPrice.toString(),
        costPriceSnapshot: item.costPriceSnapshot?.toString() ?? null,
        lineTotal: item.lineTotal.toString(),
      })),
      allowedTransitions: allowedTransitions[order.status as OrderStatus],
    };
  }
}
