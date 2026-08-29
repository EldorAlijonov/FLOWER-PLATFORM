import { randomInt } from 'node:crypto';
import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ShopRequestUser } from '../auth/auth.types';
import { AuditService } from '../auth/audit.service';
import { PasswordService } from '../auth/password.service';
import { PrismaService } from '../database/prisma.service';
import type { CreateEmployeeInput, ListEmployeesQuery, UpdateEmployeeInput } from './employees.dto';

@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly audit: AuditService,
  ) {}

  async list(user: ShopRequestUser, query: ListEmployeesQuery) {
    const where: Prisma.UserWhereInput = {
      shopId: user.shopId,
      status: query.status,
      ...(query.q
        ? {
            OR: [
              { fullName: { contains: query.q, mode: 'insensitive' } },
              { login: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [total, items] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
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

  async create(user: ShopRequestUser, input: CreateEmployeeInput) {
    if (user.role !== 'OWNER') throw new ForbiddenException({ message: 'Faqat owner xodim yaratadi.' });
    await this.assertLoginAvailable(input.login);
    const temporaryPassword = createTemporaryPassword();
    const employee = await this.prisma.user.create({
      data: {
        shopId: user.shopId,
        fullName: input.fullName,
        login: input.login,
        role: input.role,
        status: 'ACTIVE',
        mustChangePassword: true,
        passwordHash: await this.passwordService.hash(temporaryPassword),
      },
      select: this.select(),
    });
    await this.audit.record({
      action: 'EMPLOYEE_CREATED',
      entity: 'USER',
      entityId: employee.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { login: employee.login, role: employee.role },
    });
    return { employee: serialize(employee), temporaryPassword };
  }

  async update(user: ShopRequestUser, id: string, input: UpdateEmployeeInput) {
    if (user.role !== 'OWNER') throw new ForbiddenException({ message: 'Faqat owner xodim boshqaradi.' });
    const existing = await this.find(user.shopId, id);
    if (existing.role === 'OWNER' && existing.id !== user.id && input.status === 'DISABLED') {
      throw new ForbiddenException({ message: "Boshqa ownerni o'chirib bo'lmaydi." });
    }
    const employee = await this.prisma.user.update({
      where: { id },
      data: input,
      select: this.select(),
    });
    await this.audit.record({
      action: input.status === 'DISABLED' ? 'EMPLOYEE_DISABLED' : 'EMPLOYEE_UPDATED',
      entity: 'USER',
      entityId: employee.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { login: employee.login, role: employee.role, status: employee.status },
    });
    return serialize(employee);
  }

  async resetPassword(user: ShopRequestUser, id: string) {
    if (user.role !== 'OWNER') throw new ForbiddenException({ message: 'Faqat owner parol reset qiladi.' });
    const employee = await this.find(user.shopId, id);
    const temporaryPassword = createTemporaryPassword();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: employee.id },
        data: {
          passwordHash: await this.passwordService.hash(temporaryPassword),
          mustChangePassword: true,
        },
      });
      await tx.authSession.updateMany({
        where: { userId: employee.id, status: 'ACTIVE' },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });
    });
    await this.audit.record({
      action: 'EMPLOYEE_PASSWORD_RESET',
      entity: 'USER',
      entityId: employee.id,
      shopId: user.shopId,
      userId: user.id,
      metadata: { login: employee.login },
    });
    return { id: employee.id, login: employee.login, temporaryPassword };
  }

  private async find(shopId: string, id: string) {
    const employee = await this.prisma.user.findFirst({
      where: { id, shopId },
      select: this.select(),
    });
    if (!employee) throw new NotFoundException({ message: 'Xodim topilmadi.' });
    return employee;
  }

  private async assertLoginAvailable(login: string) {
    const [shopUser, platformUser] = await Promise.all([
      this.prisma.user.findUnique({ where: { login }, select: { id: true } }),
      this.prisma.platformUser.findUnique({ where: { login }, select: { id: true } }),
    ]);
    if (shopUser || platformUser) {
      throw new ConflictException({ errors: { login: 'Bu login band.' } });
    }
  }

  private select() {
    return {
      id: true,
      shopId: true,
      fullName: true,
      login: true,
      role: true,
      status: true,
      mustChangePassword: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
    } satisfies Prisma.UserSelect;
  }
}

function serialize(value: { lastLoginAt: Date | null; createdAt: Date; updatedAt: Date } & Record<string, unknown>) {
  return {
    ...value,
    lastLoginAt: value.lastLoginAt?.toISOString() ?? null,
    createdAt: value.createdAt.toISOString(),
    updatedAt: value.updatedAt.toISOString(),
  };
}

function createTemporaryPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const chars = Array.from({ length: 10 }, () => alphabet[randomInt(0, alphabet.length)]);
  return `${chars.slice(0, 5).join('')}-${chars.slice(5).join('')}`;
}
