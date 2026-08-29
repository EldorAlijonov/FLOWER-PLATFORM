import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { PrismaService } from '../database/prisma.service';
import type { ListDebtsQuery } from './debts.dto';

@Injectable()
export class DebtsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(user: ShopRequestUser, query: ListDebtsQuery) {
    const where = this.where(user.shopId, query);
    const [total, items] = await Promise.all([
      this.prisma.debt.count({ where }),
      this.prisma.debt.findMany({
        where,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: this.select(),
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

  async get(user: ShopRequestUser, id: string) {
    const debt = await this.prisma.debt.findFirst({
      where: { id, shopId: user.shopId },
      select: {
        ...this.select(),
        payments: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            amount: true,
            method: true,
            status: true,
            reference: true,
            createdAt: true,
            createdBy: { select: { id: true, fullName: true, login: true } },
          },
        },
      },
    });

    if (!debt) throw new NotFoundException({ message: 'Qarz topilmadi.' });

    return serialize(debt);
  }

  private where(shopId: string, query: ListDebtsQuery): Prisma.DebtWhereInput {
    const filters: Prisma.DebtWhereInput[] = [{ shopId }];
    if (query.status) filters.push({ status: query.status });
    if (query.customerId) filters.push({ customerId: query.customerId });
    if (query.dueBefore) filters.push({ dueDate: { lte: new Date(query.dueBefore) } });
    if (query.q) {
      filters.push({
        OR: [
          { customer: { name: { contains: query.q, mode: 'insensitive' } } },
          { customer: { phone: { contains: query.q, mode: 'insensitive' } } },
          { note: { contains: query.q, mode: 'insensitive' } },
        ],
      });
    }
    return { AND: filters };
  }

  private select() {
    return {
      id: true,
      shopId: true,
      customerId: true,
      saleId: true,
      orderId: true,
      originalAmount: true,
      remainingAmount: true,
      status: true,
      dueDate: true,
      note: true,
      createdAt: true,
      updatedAt: true,
      customer: { select: { id: true, name: true, phone: true } },
    } satisfies Prisma.DebtSelect;
  }
}

function serialize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(serialize);
  if (!value || typeof value !== 'object') return value;
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (item instanceof Date) output[key] = item.toISOString();
    else if (
      ['originalAmount', 'remainingAmount', 'amount'].includes(key) &&
      item &&
      typeof item === 'object' &&
      'toString' in item
    ) {
      output[key] = String(item);
    } else output[key] = serialize(item);
  }
  return output;
}
