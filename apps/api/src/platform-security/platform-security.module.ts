import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../database/prisma.module';
import { PlatformSecurityController } from './platform-security.controller';
import { PlatformSecurityService } from './platform-security.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [PlatformSecurityController],
  providers: [PlatformSecurityService],
  exports: [PlatformSecurityService],
})
export class PlatformSecurityModule {}
