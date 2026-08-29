import { Injectable, NotFoundException } from '@nestjs/common';
import { ExpenseStatus, Prisma } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { AuditService } from '../auth/audit.service';
import { PrismaService } from '../database/prisma.service';
import type { ExpenseCreateInput, ExpenseUpdateInput, ListExpensesQuery } from './expenses.dto';

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(user: ShopRequestUser, query: ListExpensesQuery) {
    const where = this.where(user.shopId, query);
    const [total, totalAmount, items] = await Promise.all([
      this.prisma.expense.count({ where }),
      this.prisma.expense.aggregate({ where, _sum: { amount: true } }),
      this.prisma.expense.findMany({
        where,
        orderBy: { expenseDate: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: this.select(),
      }),
    ]);

    return {
      items: items.map(serialize),
      summary: { totalAmount: totalAmount._sum.amount?.toString() ?? '0' },
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async create(user: ShopRequestUser, input: ExpenseCreateInput) {
    const expense = await this.prisma.expense.create({
      data: {
        shopId: user.shopId,
        category: input.category,
        amount: new Prisma.Decimal(input.amount),
        description: input.description,
        paymentMethod: input.paymentMethod,
        expenseDate: new Date(input.expenseDate),
        createdById: user.id,
      },
      select: this.select(),
    });

    await this.audit.record({
      action: 'EXPENSE_CREATED',
      entity: 'EXPENSE',
      entityId: expense.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { amount: expense.amount.toString(), category: expense.category },
    });

    return serialize(expense);
  }

  async update(user: ShopRequestUser, id: string, input: ExpenseUpdateInput) {
    await this.assertExpense(user.shopId, id);
    const expense = await this.prisma.expense.update({
      where: { id },
      data: {
        category: input.category,
        amount: input.amount === undefined ? undefined : new Prisma.Decimal(input.amount),
        description: input.description,
        paymentMethod: input.paymentMethod,
        expenseDate: input.expenseDate ? new Date(input.expenseDate) : undefined,
      },
      select: this.select(),
    });

    await this.audit.record({
      action: 'EXPENSE_UPDATED',
      entity: 'EXPENSE',
      entityId: expense.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { amount: expense.amount.toString(), category: expense.category },
    });

    return serialize(expense);
  }

  async cancel(user: ShopRequestUser, id: string) {
    await this.assertExpense(user.shopId, id);
    const expense = await this.prisma.expense.update({
      where: { id },
      data: { status: ExpenseStatus.CANCELLED },
      select: this.select(),
    });

    await this.audit.record({
      action: 'EXPENSE_CANCELLED',
      entity: 'EXPENSE',
      entityId: expense.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { amount: expense.amount.toString(), category: expense.category },
    });

    return serialize(expense);
  }

  private async assertExpense(shopId: string, id: string) {
    const expense = await this.prisma.expense.findFirst({ where: { id, shopId }, select: { id: true } });
    if (!expense) throw new NotFoundException({ message: 'Xarajat topilmadi.' });
  }

  private where(shopId: string, query: ListExpensesQuery): Prisma.ExpenseWhereInput {
    const filters: Prisma.ExpenseWhereInput[] = [{ shopId }];
    if (query.status) filters.push({ status: query.status });
    if (query.category) filters.push({ category: query.category });
    if (query.from || query.to) {
      filters.push({
        expenseDate: {
          gte: query.from ? new Date(query.from) : undefined,
          lte: query.to ? endOfDay(query.to) : undefined,
        },
      });
    }
    return { AND: filters };
  }

  private select() {
    return {
      id: true,
      shopId: true,
      category: true,
      amount: true,
      description: true,
      paymentMethod: true,
      status: true,
      expenseDate: true,
      createdAt: true,
      updatedAt: true,
      createdBy: { select: { id: true, fullName: true, login: true } },
    } satisfies Prisma.ExpenseSelect;
  }
}

function serialize(value: Record<string, unknown>) {
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (item instanceof Date) output[key] = item.toISOString();
    else if (key === 'amount' && item && typeof item === 'object' && 'toString' in item) {
      output[key] = String(item);
    } else output[key] = item;
  }
  return output;
}

function endOfDay(value: string) {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
}
