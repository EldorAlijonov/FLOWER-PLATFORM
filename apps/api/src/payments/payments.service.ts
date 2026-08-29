import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DebtStatus, PaymentStatus, Prisma } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { AuditService } from '../auth/audit.service';
import { PrismaService } from '../database/prisma.service';
import type { CreatePaymentInput, ListPaymentsQuery } from './payments.dto';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(user: ShopRequestUser, query: ListPaymentsQuery) {
    const where = this.paymentWhere(user.shopId, query);
    const [total, items] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: this.paymentSelect(),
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

  async create(user: ShopRequestUser, input: CreatePaymentInput) {
    const payment = await this.prisma.$transaction(async (tx) => {
      const amount = new Prisma.Decimal(input.amount).toDecimalPlaces(2);
      const customerId = await this.resolveCustomer(tx, user.shopId, input);

      if (input.debtId) {
        const debt = await tx.debt.findFirst({
          where: { id: input.debtId, shopId: user.shopId, status: { in: ['OPEN', 'PARTIALLY_PAID'] } },
          select: { id: true, remainingAmount: true },
        });

        if (!debt) {
          throw new BadRequestException({
            message: "Ma'lumotlarni tekshiring.",
            errors: { debtId: 'Qarz topilmadi yoki yopilgan.' },
          });
        }

        if (amount.gt(debt.remainingAmount)) {
          throw new BadRequestException({
            message: "Ma'lumotlarni tekshiring.",
            errors: { amount: 'To lov qolgan qarzdan katta bolmasin.' },
          });
        }

        const remaining = debt.remainingAmount.sub(amount).toDecimalPlaces(2);
        await tx.debt.update({
          where: { id: debt.id },
          data: {
            remainingAmount: remaining,
            status: remaining.eq(0) ? DebtStatus.PAID : DebtStatus.PARTIALLY_PAID,
          },
        });
      }

      if (input.orderId) {
        const order = await tx.order.findFirst({
          where: { id: input.orderId, shopId: user.shopId },
          select: { id: true, paidAmount: true, remainingAmount: true, total: true },
        });
        if (!order) throw new BadRequestException({ errors: { orderId: 'Buyurtma topilmadi.' } });
        if (amount.gt(order.remainingAmount)) {
          throw new BadRequestException({ errors: { amount: 'To lov order qoldigidan katta.' } });
        }
        const paidAmount = order.paidAmount.add(amount);
        const remainingAmount = order.remainingAmount.sub(amount);
        await tx.order.update({
          where: { id: order.id },
          data: {
            paidAmount,
            remainingAmount,
            paymentStatus: remainingAmount.eq(0) ? 'PAID' : 'PARTIALLY_PAID',
          },
        });
      }

      return tx.payment.create({
        data: {
          shopId: user.shopId,
          customerId,
          orderId: input.orderId,
          saleId: input.saleId,
          debtId: input.debtId,
          amount,
          method: input.method,
          reference: input.reference,
          createdById: user.id,
        },
        select: this.paymentSelect(),
      });
    });

    await this.audit.record({
      action: input.debtId ? 'DEBT_PAYMENT_RECEIVED' : 'PAYMENT_CREATED',
      entity: 'PAYMENT',
      entityId: payment.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { amount: payment.amount.toString(), method: payment.method },
    });

    return serialize(payment);
  }

  async get(user: ShopRequestUser, id: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, shopId: user.shopId },
      select: this.paymentSelect(),
    });

    if (!payment) throw new NotFoundException({ message: "To'lov topilmadi." });

    return serialize(payment);
  }

  async cancel(user: ShopRequestUser, id: string) {
    const payment = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findFirst({
        where: { id, shopId: user.shopId, status: PaymentStatus.COMPLETED },
        select: {
          id: true,
          amount: true,
          debtId: true,
          orderId: true,
          shopId: true,
        },
      });

      if (!existing) throw new NotFoundException({ message: "To'lov topilmadi yoki bekor qilingan." });

      if (existing.debtId) {
        const debt = await tx.debt.findFirst({
          where: { id: existing.debtId, shopId: user.shopId },
          select: { id: true, originalAmount: true, remainingAmount: true },
        });
        if (!debt) throw new NotFoundException({ message: 'Qarz topilmadi.' });
        const remainingAmount = Prisma.Decimal.min(
          debt.originalAmount,
          debt.remainingAmount.add(existing.amount),
        ).toDecimalPlaces(2);
        await tx.debt.update({
          where: { id: debt.id },
          data: {
            remainingAmount,
            status: remainingAmount.eq(0)
              ? DebtStatus.PAID
              : remainingAmount.eq(debt.originalAmount)
                ? DebtStatus.OPEN
                : DebtStatus.PARTIALLY_PAID,
          },
        });
      }

      if (existing.orderId) {
        const order = await tx.order.findFirst({
          where: { id: existing.orderId, shopId: user.shopId },
          select: { id: true, paidAmount: true, remainingAmount: true },
        });
        if (!order) throw new NotFoundException({ message: 'Buyurtma topilmadi.' });
        const paidAmount = Prisma.Decimal.max(0, order.paidAmount.sub(existing.amount)).toDecimalPlaces(2);
        const remainingAmount = order.remainingAmount.add(existing.amount).toDecimalPlaces(2);
        await tx.order.update({
          where: { id: order.id },
          data: {
            paidAmount,
            remainingAmount,
            paymentStatus: paidAmount.eq(0) ? 'UNPAID' : 'PARTIALLY_PAID',
          },
        });
      }

      return tx.payment.update({
        where: { id: existing.id },
        data: { status: PaymentStatus.CANCELLED },
        select: this.paymentSelect(),
      });
    });

    await this.audit.record({
      action: 'PAYMENT_CANCELLED',
      entity: 'PAYMENT',
      entityId: payment.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { amount: payment.amount.toString(), method: payment.method },
    });

    return serialize(payment);
  }

  private async resolveCustomer(
    tx: Prisma.TransactionClient,
    shopId: string,
    input: CreatePaymentInput,
  ) {
    if (input.customerId) {
      const customer = await tx.customer.findFirst({ where: { id: input.customerId, shopId } });
      if (!customer) throw new BadRequestException({ errors: { customerId: 'Mijoz topilmadi.' } });
      return input.customerId;
    }

    if (input.debtId) {
      const debt = await tx.debt.findFirst({
        where: { id: input.debtId, shopId },
        select: { customerId: true },
      });
      return debt?.customerId ?? null;
    }

    return null;
  }

  private paymentWhere(shopId: string, query: ListPaymentsQuery): Prisma.PaymentWhereInput {
    const filters: Prisma.PaymentWhereInput[] = [{ shopId }];
    if (query.q) {
      filters.push({
        OR: [
          { reference: { contains: query.q, mode: 'insensitive' } },
          { customer: { name: { contains: query.q, mode: 'insensitive' } } },
          { customer: { phone: { contains: query.q, mode: 'insensitive' } } },
        ],
      });
    }
    if (query.customerId) filters.push({ customerId: query.customerId });
    if (query.method) filters.push({ method: query.method });
    if (query.status) filters.push({ status: query.status });
    if (query.from || query.to) {
      filters.push({
        createdAt: {
          gte: query.from ? new Date(query.from) : undefined,
          lte: query.to ? endOfDay(query.to) : undefined,
        },
      });
    }
    return { AND: filters };
  }

  private paymentSelect() {
    return {
      id: true,
      shopId: true,
      customerId: true,
      orderId: true,
      saleId: true,
      debtId: true,
      amount: true,
      method: true,
      status: true,
      reference: true,
      createdAt: true,
      customer: { select: { id: true, name: true, phone: true } },
      createdBy: { select: { id: true, fullName: true, login: true } },
    } satisfies Prisma.PaymentSelect;
  }
}

function serialize(value: Record<string, unknown>) {
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (item instanceof Date) output[key] = item.toISOString();
    else if (item && typeof item === 'object' && 'toString' in item && key === 'amount') output[key] = String(item);
    else output[key] = item;
  }
  return output;
}

function endOfDay(value: string) {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
}
