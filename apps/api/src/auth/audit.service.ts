import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

type AuthAuditInput = {
  action: string;
  entity: string;
  entityId?: string;
  shopId?: string;
  userId?: string;
  platformUserId?: string;
  metadata?: Record<string, unknown>;
};

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuthAuditInput) {
    await this.prisma.auditLog.create({
      data: {
        action: input.action,
        entity: input.entity,
        entityId: input.entityId,
        shopId: input.shopId,
        userId: input.userId,
        platformUserId: input.platformUserId,
        metadata: sanitizeAuditMetadata(input.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }
}

function sanitizeAuditMetadata(metadata: Record<string, unknown>) {
  const blocked = ['password', 'token', 'refreshToken', 'secret', 'authorization'];
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(metadata)) {
    const normalized = key.toLowerCase();
    sanitized[key] = blocked.some((blockedKey) => normalized.includes(blockedKey.toLowerCase()))
      ? '[REDACTED]'
      : value;
  }

  return sanitized;
}
