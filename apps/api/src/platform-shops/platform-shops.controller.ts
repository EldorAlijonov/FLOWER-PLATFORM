import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PlatformAuthGuard } from '../auth/platform-auth.guard';
import type { AuthenticatedRequest } from '../auth/auth.types';
import {
  createPlatformShopSchema,
  createServicePlanSchema,
  deletePlatformAuditLogsSchema,
  listPlatformAuditQuerySchema,
  listPlatformShopsQuerySchema,
  updateShopSubscriptionSchema,
  updatePlatformShopSchema,
  updateServicePlanSchema,
  zodFieldErrors,
} from './platform-shops.dto';
import { PlatformShopsService } from './platform-shops.service';

@Controller('v1/platform/dashboard')
@UseGuards(PlatformAuthGuard)
export class PlatformDashboardController {
  constructor(private readonly platformShopsService: PlatformShopsService) {}

  @Get()
  dashboard() {
    return this.platformShopsService.getDashboard();
  }
}

@Controller('v1/platform/audit')
@UseGuards(PlatformAuthGuard)
export class PlatformAuditController {
  constructor(private readonly platformShopsService: PlatformShopsService) {}

  @Get()
  listAudit(@Query() query: unknown) {
    const parsed = listPlatformAuditQuerySchema.safeParse(query);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "So'rov parametrlarini tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.platformShopsService.listAuditLogs(parsed.data);
  }

  @Delete('bulk')
  deleteSelected(@Body() body: unknown) {
    const parsed = deletePlatformAuditLogsSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.platformShopsService.deleteAuditLogs(parsed.data.ids);
  }

  @Delete('clear')
  clearAudit() {
    return this.platformShopsService.clearAuditLogs();
  }
}

@Controller('v1/platform/plans')
@UseGuards(PlatformAuthGuard)
export class PlatformPlansController {
  constructor(private readonly platformShopsService: PlatformShopsService) {}

  @Get()
  listPlans() {
    return this.platformShopsService.listPlans();
  }

  @Post()
  createPlan(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = createServicePlanSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.platformShopsService.createPlan(parsed.data, request.platformUser!.id);
  }

  @Patch(':code')
  updatePlan(
    @Param('code') code: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const parsed = updateServicePlanSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.platformShopsService.updatePlan(code, parsed.data, request.platformUser!.id);
  }

  @Post(':code/activate')
  activatePlan(@Param('code') code: string, @Req() request: AuthenticatedRequest) {
    return this.platformShopsService.setPlanActive(code, true, request.platformUser!.id);
  }

  @Post(':code/deactivate')
  deactivatePlan(@Param('code') code: string, @Req() request: AuthenticatedRequest) {
    return this.platformShopsService.setPlanActive(code, false, request.platformUser!.id);
  }
}

@Controller('v1/platform/shops')
@UseGuards(PlatformAuthGuard)
export class PlatformShopsController {
  constructor(private readonly platformShopsService: PlatformShopsService) {}

  @Get()
  listShops(@Query() query: unknown) {
    const parsed = listPlatformShopsQuerySchema.safeParse(query);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "So'rov parametrlarini tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.platformShopsService.listShops(parsed.data);
  }

  @Get(':id')
  getShop(@Param('id') id: string) {
    return this.platformShopsService.getShop(id);
  }

  @Post()
  createShop(@Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = createPlatformShopSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.platformShopsService.createShop(parsed.data, request.platformUser!.id);
  }

  @Patch(':id')
  updateShop(@Param('id') id: string, @Body() body: unknown, @Req() request: AuthenticatedRequest) {
    const parsed = updatePlatformShopSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.platformShopsService.updateShop(id, parsed.data, request.platformUser!.id);
  }

  @Patch(':id/subscription')
  updateSubscription(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ) {
    const parsed = updateShopSubscriptionSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException({
        message: "Ma'lumotlarni tekshiring.",
        errors: zodFieldErrors(parsed.error),
      });
    }

    return this.platformShopsService.updateSubscription(id, parsed.data, request.platformUser!.id);
  }

  @Post(':id/block')
  blockShop(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.platformShopsService.blockShop(id, request.platformUser!.id);
  }

  @Post(':id/unblock')
  unblockShop(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.platformShopsService.unblockShop(id, request.platformUser!.id);
  }

  @Post(':id/reset-owner-password')
  resetOwnerPassword(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.platformShopsService.resetOwnerPassword(id, request.platformUser!.id);
  }

  @Post(':id/revoke-sessions')
  revokeShopSessions(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.platformShopsService.revokeShopSessions(id, request.platformUser!.id);
  }

  @Delete(':id')
  deleteShop(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.platformShopsService.deleteShop(id, request.platformUser!.id);
  }

  @Post(':id/archive')
  archiveShop(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.platformShopsService.archiveShop(id, request.platformUser!.id);
  }

  @Post(':id/unarchive')
  unarchiveShop(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.platformShopsService.unarchiveShop(id, request.platformUser!.id);
  }
}
