import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

type HealthStatus = 'HEALTHY' | 'DEGRADED' | 'DOWN';
type ComponentStatus = 'UP' | 'DOWN';

@Injectable()
export class PlatformSystemService {
  private readonly logger = new Logger(PlatformSystemService.name);
  private readonly startedAt = Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async health() {
    const apiStartedAt = Date.now();
    const databaseCheck = await this.checkDatabase();
    const notifications = this.notifications.health();
    const status: HealthStatus =
      databaseCheck.status === 'UP' && notifications.status === 'UP' ? 'HEALTHY' : 'DEGRADED';

    return {
      status,
      api: 'UP' as ComponentStatus,
      database: databaseCheck.status,
      notifications: notifications.status,
      apiLatencyMs: Date.now() - apiStartedAt,
      databaseLatencyMs: databaseCheck.latencyMs,
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      version: process.env.npm_package_version ?? '0.1.0',
      environment: process.env.NODE_ENV ?? 'development',
      lastCheck: new Date().toISOString(),
    };
  }

  private async checkDatabase(): Promise<{ status: ComponentStatus; latencyMs: number | null }> {
    const startedAt = Date.now();

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'UP', latencyMs: Date.now() - startedAt };
    } catch (error) {
      this.logger.error('Database health check failed', error instanceof Error ? error.stack : undefined);
      return { status: 'DOWN', latencyMs: null };
    }
  }
}
