import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { hashSessionToken } from '../auth/session-cookie';

@Injectable()
export class PlatformSecurityService {
  constructor(private readonly prisma: PrismaService) {}

  async getSecurityCenter(platformUserId: string, currentToken: string | undefined) {
    const currentTokenHash = currentToken ? hashSessionToken(currentToken) : undefined;
    const [sessions, failedLogins, blockedShops, securityNotifications] = await Promise.all([
      this.prisma.authSession.findMany({
        where: { platformUserId, scope: 'PLATFORM' },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          tokenHash: true,
          status: true,
          ipAddress: true,
          userAgent: true,
          lastSeenAt: true,
          expiresAt: true,
          revokedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.auditLog.findMany({
        where: {
          entity: 'PLATFORM_AUTH',
          action: { in: ['LOGIN_FAILED', 'PLATFORM_LOGIN_FAILED'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          action: true,
          createdAt: true,
          metadata: true,
          platformUser: { select: { id: true, login: true } },
        },
      }),
      this.prisma.shop.count({ where: { status: 'BLOCKED' } }),
      this.prisma.notification.findMany({
        where: { platformUserId, category: 'SECURITY', isArchived: false },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          type: true,
          category: true,
          title: true,
          message: true,
          actionUrl: true,
          actionLabel: true,
          isRead: true,
          isImportant: true,
          isArchived: true,
          createdAt: true,
          readAt: true,
          archivedAt: true,
          metadata: true,
          shop: { select: { id: true, name: true } },
        },
      }),
    ]);

    return {
      sessions: sessions.map((session) => ({
        id: session.id,
        status: session.status,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        deviceName: deviceName(session.userAgent),
        lastSeenAt: session.lastSeenAt?.toISOString() ?? null,
        expiresAt: session.expiresAt.toISOString(),
        revokedAt: session.revokedAt?.toISOString() ?? null,
        createdAt: session.createdAt.toISOString(),
        current: currentTokenHash === session.tokenHash,
      })),
      failedLogins: failedLogins.map((log) => {
        const metadata =
          log.metadata && typeof log.metadata === 'object'
            ? (log.metadata as Record<string, unknown>)
            : {};

        return {
          id: log.id,
          action: log.action,
          login: typeof metadata.login === 'string' ? metadata.login : log.platformUser?.login ?? '-',
          ipAddress: typeof metadata.ip === 'string' ? metadata.ip : null,
          reason: typeof metadata.reason === 'string' ? metadata.reason : null,
          createdAt: log.createdAt.toISOString(),
        };
      }),
      blockedShops,
      securityNotifications: securityNotifications.map((notification) => ({
        ...notification,
        createdAt: notification.createdAt.toISOString(),
        readAt: notification.readAt?.toISOString() ?? null,
        archivedAt: notification.archivedAt?.toISOString() ?? null,
      })),
    };
  }

  async revokeSession(platformUserId: string, sessionId: string, currentToken: string | undefined) {
    const session = await this.prisma.authSession.findFirst({
      where: { id: sessionId, platformUserId, scope: 'PLATFORM' },
      select: { id: true, tokenHash: true, status: true },
    });

    if (!session) {
      throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Sessiya topilmadi.' });
    }

    if (currentToken && session.tokenHash === hashSessionToken(currentToken)) {
      throw new ForbiddenException({
        code: 'CURRENT_SESSION_REVOKE_FORBIDDEN',
        message: "Joriy sessiyani shu joydan bekor qilib bo'lmaydi.",
      });
    }

    if (session.status !== 'ACTIVE') {
      return { ok: true, revoked: 0 };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.authSession.update({
        where: { id: sessionId },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          action: 'SESSION_REVOKED',
          entity: 'PLATFORM_AUTH',
          platformUserId,
          metadata: { sessionId },
        },
      });
    });

    return { ok: true, revoked: 1 };
  }

  async revokeOtherSessions(platformUserId: string, currentToken: string | undefined) {
    const currentTokenHash = currentToken ? hashSessionToken(currentToken) : undefined;
    const result = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.authSession.updateMany({
        where: {
          platformUserId,
          scope: 'PLATFORM',
          status: 'ACTIVE',
          tokenHash: currentTokenHash ? { not: currentTokenHash } : undefined,
        },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          action: 'SESSION_REVOKED',
          entity: 'PLATFORM_AUTH',
          platformUserId,
          metadata: { scope: 'OTHER_PLATFORM_SESSIONS', revokedCount: revoked.count },
        },
      });

      return revoked;
    });

    return { ok: true, revoked: result.count };
  }
}

function deviceName(userAgent: string | null) {
  if (!userAgent) return 'Unknown device';
  if (userAgent.includes('Edg/')) return 'Microsoft Edge';
  if (userAgent.includes('Chrome/')) return 'Chrome';
  if (userAgent.includes('Firefox/')) return 'Firefox';
  if (userAgent.includes('Safari/')) return 'Safari';
  return 'Browser';
}
