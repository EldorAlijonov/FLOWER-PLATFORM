import { Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { authCookies } from '../auth/auth.constants';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { PlatformAuthGuard } from '../auth/platform-auth.guard';
import { getCookieValue } from '../auth/session-cookie';
import { PlatformSecurityService } from './platform-security.service';

@Controller('v1/platform/security')
@UseGuards(PlatformAuthGuard)
export class PlatformSecurityController {
  constructor(private readonly platformSecurityService: PlatformSecurityService) {}

  @Get()
  getSecurityCenter(@Req() request: AuthenticatedRequest) {
    const token = getCookieValue(request.headers.cookie, authCookies.platform);
    return this.platformSecurityService.getSecurityCenter(request.platformUser!.id, token);
  }

  @Get('sessions')
  getSessions(@Req() request: AuthenticatedRequest) {
    const token = getCookieValue(request.headers.cookie, authCookies.platform);
    return this.platformSecurityService.getSecurityCenter(request.platformUser!.id, token);
  }

  @Post('sessions/:id/revoke')
  revokeSession(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    const token = getCookieValue(request.headers.cookie, authCookies.platform);
    return this.platformSecurityService.revokeSession(request.platformUser!.id, id, token);
  }

  @Post('sessions/revoke-others')
  revokeOtherSessions(@Req() request: AuthenticatedRequest) {
    const token = getCookieValue(request.headers.cookie, authCookies.platform);
    return this.platformSecurityService.revokeOtherSessions(request.platformUser!.id, token);
  }
}
