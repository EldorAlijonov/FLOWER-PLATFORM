export const shopPermissions = [
  'products.read',
  'products.create',
  'products.update',
  'products.archive',
  'customers.read',
  'customers.create',
  'customers.update',
  'customers.archive',
  'orders.read',
  'orders.create',
  'orders.update',
  'orders.change_status',
  'orders.cancel',
  'sales.create',
  'inventory.read',
  'inventory.adjust',
  'debts.read',
  'debts.manage',
  'expenses.read',
  'expenses.create',
  'reports.read',
  'staff.manage',
  'settings.manage',
] as const;

export type ShopPermission = (typeof shopPermissions)[number];

export const ownerPermissions = [...shopPermissions];

export const defaultRolePermissions: Record<string, ShopPermission[]> = {
  OWNER: ownerPermissions,
  MANAGER: [
    'products.read',
    'products.create',
    'products.update',
    'customers.read',
    'customers.create',
    'customers.update',
    'customers.archive',
    'orders.read',
    'orders.create',
    'orders.update',
    'orders.change_status',
    'sales.create',
    'inventory.read',
    'inventory.adjust',
    'debts.read',
    'debts.manage',
    'expenses.read',
    'expenses.create',
    'reports.read',
  ],
  STAFF: [
    'products.read',
    'customers.read',
    'orders.read',
    'orders.create',
    'orders.update',
    'orders.change_status',
    'sales.create',
    'inventory.read',
    'debts.read',
  ],
};

export function permissionsForRole(role: string) {
  return defaultRolePermissions[role] ?? defaultRolePermissions.STAFF;
}
