import { Module } from '@nestjs/common';
import { AuditService } from '../auth/audit.service';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../database/prisma.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [OrdersController],
  providers: [AuditService, OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
