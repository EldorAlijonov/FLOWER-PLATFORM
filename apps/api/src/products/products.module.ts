import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditService } from '../auth/audit.service';
import { ProductCategoriesController, ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  imports: [AuthModule],
  controllers: [ProductsController, ProductCategoriesController],
  providers: [ProductsService, AuditService],
})
export class ProductsModule {}
