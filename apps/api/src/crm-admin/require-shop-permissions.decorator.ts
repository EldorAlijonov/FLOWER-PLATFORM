import { SetMetadata } from '@nestjs/common';
import type { ShopPermission } from './crm-permissions';

export const requiredShopPermissionsKey = 'requiredShopPermissions';

export function RequireShopPermissions(...permissions: ShopPermission[]) {
  return SetMetadata(requiredShopPermissionsKey, permissions);
}
