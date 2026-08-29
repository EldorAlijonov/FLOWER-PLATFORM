import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { PrismaService } from '../database/prisma.service';
import type { ReportRangeQuery } from './reports.dto';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(user: ShopRequestUser, query: ReportRangeQuery) {
    const range = this.range(query);
    const [
      sales,
      payments,
      debts,
      expenses,
      ordersCount,
      topProducts,
      paymentMethods,
    ] = await Promise.all([
      this.prisma.sale.aggregate({
        where: { shopId: user.shopId, status: 'COMPLETED', createdAt: range },
        _sum: { total: true, discount: true, paidAmount: true, debtAmount: true },
        _count: { id: true },
        _avg: { total: true },
      }),
      this.prisma.payment.aggregate({
        where: { shopId: user.shopId, status: 'COMPLETED', createdAt: range },
        _sum: { amount: true },
      }),
      this.prisma.debt.aggregate({
        where: { shopId: user.shopId, status: { in: ['OPEN', 'PARTIALLY_PAID'] } },
        _sum: { remainingAmount: true },
      }),
      this.prisma.expense.aggregate({
        where: { shopId: user.shopId, status: 'ACTIVE', expenseDate: range },
        _sum: { amount: true },
      }),
      this.prisma.order.count({ where: { shopId: user.shopId, createdAt: range } }),
      this.prisma.saleItem.groupBy({
        by: ['productNameSnapshot'],
        where: { sale: { shopId: user.shopId, status: 'COMPLETED', createdAt: range } },
        _sum: { quantity: true, lineTotal: true },
        orderBy: { _sum: { lineTotal: 'desc' } },
        take: 10,
      }),
      this.prisma.payment.groupBy({
        by: ['method'],
        where: { shopId: user.shopId, status: 'COMPLETED', createdAt: range },
        _sum: { amount: true },
        _count: { id: true },
      }),
    ]);

    const revenue = sales._sum.total ?? new Prisma.Decimal(0);
    const totalExpenses = expenses._sum.amount ?? new Prisma.Decimal(0);
    const grossProfit = await this.calculateGrossProfit(user.shopId, range);
    const netProfit = grossProfit.sub(totalExpenses).toDecimalPlaces(2);

    return {
      range: {
        from: range.gte instanceof Date ? range.gte.toISOString() : null,
        to: range.lte instanceof Date ? range.lte.toISOString() : null,
      },
      totals: {
        revenue: revenue.toString(),
        payments: (payments._sum.amount ?? new Prisma.Decimal(0)).toString(),
        debt: (debts._sum.remainingAmount ?? new Prisma.Decimal(0)).toString(),
        expenses: totalExpenses.toString(),
        grossProfit: grossProfit.toString(),
        netProfit: netProfit.toString(),
        salesCount: sales._count.id,
        ordersCount,
        averageSale: (sales._avg.total ?? new Prisma.Decimal(0)).toString(),
      },
      topProducts: topProducts.map((product) => ({
        name: product.productNameSnapshot,
        quantity: product._sum.quantity?.toString() ?? '0',
        total: product._sum.lineTotal?.toString() ?? '0',
      })),
      paymentMethods: paymentMethods.map((method) => ({
        method: method.method,
        count: method._count.id,
        amount: method._sum.amount?.toString() ?? '0',
      })),
    };
  }

  private async calculateGrossProfit(shopId: string, range: Prisma.DateTimeFilter) {
    const items = await this.prisma.saleItem.findMany({
      where: { sale: { shopId, status: 'COMPLETED', createdAt: range } },
      select: { quantity: true, unitPrice: true, costPriceSnapshot: true },
    });

    return items
      .reduce((sum, item) => {
        const cost = item.costPriceSnapshot ?? new Prisma.Decimal(0);
        return sum.add(item.unitPrice.sub(cost).mul(item.quantity));
      }, new Prisma.Decimal(0))
      .toDecimalPlaces(2);
  }

  private range(query: ReportRangeQuery): Prisma.DateTimeFilter {
    const now = new Date();
    const from = query.from ? new Date(query.from) : startOfDay(now);
    const to = query.to ? endOfDay(query.to) : endOfDay(now);
    return { gte: from, lte: to };
  }
}

function startOfDay(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function endOfDay(value: string | Date) {
  const date = new Date(value);
  date.setHours(23, 59, 59, 999);
  return date;
}
