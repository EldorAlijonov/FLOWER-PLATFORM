import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CustomerStatus, Prisma } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { AuditService } from '../auth/audit.service';
import { PrismaService } from '../database/prisma.service';
import { normalizeUzPhone } from './customers.dto';
import type { CustomerCreateInput, CustomerListQuery, CustomerUpdateInput } from './customers.dto';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listCustomers(user: ShopRequestUser, query: CustomerListQuery) {
    const where = this.customerWhere(user.shopId, query);
    const [total, items] = await Promise.all([
      this.prisma.customer.count({ where }),
      this.prisma.customer.findMany({
        where,
        orderBy: this.customerOrderBy(query),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: this.customerSelect(),
      }),
    ]);

    return {
      items: items.map((item) => this.serializeCustomer(item)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getCustomer(user: ShopRequestUser, id: string) {
    const customer = await this.findCustomer(user.shopId, id);
    return this.serializeCustomer(customer);
  }

  async createCustomer(user: ShopRequestUser, input: CustomerCreateInput) {
    await this.assertUniquePhone(user.shopId, input.phone);
    const customer = await this.prisma.customer.create({
      data: {
        shopId: user.shopId,
        name: input.name,
        phone: input.phone,
        secondaryPhone: input.secondaryPhone,
        address: input.address,
        note: input.note,
        birthday: input.birthday ? new Date(input.birthday) : null,
      },
      select: this.customerSelect(),
    });

    await this.audit.record({
      action: 'CUSTOMER_CREATED',
      entity: 'CUSTOMER',
      entityId: customer.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: customer.name },
    });

    return this.serializeCustomer(customer);
  }

  async updateCustomer(user: ShopRequestUser, id: string, input: CustomerUpdateInput) {
    await this.findCustomer(user.shopId, id);

    if (input.phone) {
      await this.assertUniquePhone(user.shopId, input.phone, id);
    }

    const customer = await this.prisma.customer.update({
      where: { id },
      data: {
        name: input.name,
        phone: input.phone,
        secondaryPhone: input.secondaryPhone,
        address: input.address,
        note: input.note,
        birthday: input.birthday === undefined ? undefined : input.birthday ? new Date(input.birthday) : null,
      },
      select: this.customerSelect(),
    });

    await this.audit.record({
      action: 'CUSTOMER_UPDATED',
      entity: 'CUSTOMER',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: customer.name },
    });

    return this.serializeCustomer(customer);
  }

  async archiveCustomer(user: ShopRequestUser, id: string) {
    await this.findCustomer(user.shopId, id);
    const customer = await this.prisma.customer.update({
      where: { id },
      data: { status: CustomerStatus.ARCHIVED, archivedAt: new Date() },
      select: this.customerSelect(),
    });

    await this.audit.record({
      action: 'CUSTOMER_ARCHIVED',
      entity: 'CUSTOMER',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: customer.name },
    });

    return this.serializeCustomer(customer);
  }

  async restoreCustomer(user: ShopRequestUser, id: string) {
    const existing = await this.findCustomer(user.shopId, id);
    await this.assertUniquePhone(user.shopId, existing.phone, id);
    const customer = await this.prisma.customer.update({
      where: { id },
      data: { status: CustomerStatus.ACTIVE, archivedAt: null },
      select: this.customerSelect(),
    });

    await this.audit.record({
      action: 'CUSTOMER_RESTORED',
      entity: 'CUSTOMER',
      entityId: id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { name: customer.name },
    });

    return this.serializeCustomer(customer);
  }

  private async findCustomer(shopId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, shopId },
      select: this.customerSelect(),
    });

    if (!customer) {
      throw new NotFoundException({ message: 'Mijoz topilmadi.' });
    }

    return customer;
  }

  private async assertUniquePhone(shopId: string, phone: string, exceptId?: string) {
    const existing = await this.prisma.customer.findFirst({
      where: { shopId, phone, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException({
        code: 'CUSTOMER_PHONE_EXISTS',
        message: 'Bu telefon raqamli mijoz mavjud.',
        errors: { phone: 'Bu telefon raqamli mijoz mavjud.' },
      });
    }
  }

  private customerWhere(shopId: string, query: CustomerListQuery): Prisma.CustomerWhereInput {
    const filters: Prisma.CustomerWhereInput[] = [{ shopId }];

    if (query.status) {
      filters.push({ status: query.status });
    }

    if (query.q) {
      const normalizedPhone = normalizeUzPhone(query.q);
      filters.push({
        OR: [
          { name: { contains: query.q, mode: 'insensitive' } },
          { phone: { contains: normalizedPhone || query.q, mode: 'insensitive' } },
          { secondaryPhone: { contains: normalizedPhone || query.q, mode: 'insensitive' } },
        ],
      });
    }

    return { AND: filters };
  }

  private customerOrderBy(query: CustomerListQuery): Prisma.CustomerOrderByWithRelationInput[] {
    const direction = query.sortOrder;
    if (query.sortBy === 'name') return [{ name: direction }];
    if (query.sortBy === 'updatedAt') return [{ updatedAt: direction }];
    return [{ createdAt: direction }];
  }

  private customerSelect() {
    return {
      id: true,
      shopId: true,
      name: true,
      phone: true,
      secondaryPhone: true,
      address: true,
      note: true,
      birthday: true,
      status: true,
      archivedAt: true,
      createdAt: true,
      updatedAt: true,
    } satisfies Prisma.CustomerSelect;
  }

  private serializeCustomer(customer: {
    id: string;
    shopId: string;
    name: string;
    phone: string;
    secondaryPhone: string | null;
    address: string | null;
    note: string | null;
    birthday: Date | null;
    status: string;
    archivedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      ...customer,
      birthday: customer.birthday?.toISOString().slice(0, 10) ?? null,
      archivedAt: customer.archivedAt?.toISOString() ?? null,
      createdAt: customer.createdAt.toISOString(),
      updatedAt: customer.updatedAt.toISOString(),
      summary: {
        totalOrders: 0,
        totalPurchases: '0',
        totalDebt: '0',
        lastPurchaseAt: null,
      },
    };
  }
}
