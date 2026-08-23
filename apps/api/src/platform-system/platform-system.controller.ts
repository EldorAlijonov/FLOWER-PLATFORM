import { Controller, Get, UseGuards } from '@nestjs/common';
import { PlatformAuthGuard } from '../auth/platform-auth.guard';
import { PlatformSystemService } from './platform-system.service';

@Controller('v1/platform/system')
@UseGuards(PlatformAuthGuard)
export class PlatformSystemController {
  constructor(private readonly platformSystemService: PlatformSystemService) {}

  @Get('health')
  health() {
    return this.platformSystemService.health();
  }
}
