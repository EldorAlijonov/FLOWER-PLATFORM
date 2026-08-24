import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { authMessages } from '../auth/auth.constants';
import { requiredShopPermissionsKey } from './require-shop-permissions.decorator';
import type { ShopPermission } from './crm-permissions';

@Injectable()
export class ShopPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<ShopPermission[]>(
      requiredShopPermissionsKey,
      [context.getHandler(), context.getClass()],
    );

    if (!required?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const userPermissions = new Set(request.user?.permissions ?? []);
    const allowed = required.every((permission) => userPermissions.has(permission));

    if (!allowed) {
      throw new ForbiddenException(authMessages.forbidden);
    }

    return true;
  }
}
