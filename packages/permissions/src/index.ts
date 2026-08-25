export const permissions = {
  ordersRead: 'orders.read',
  ordersCreate: 'orders.create',
  ordersUpdate: 'orders.update',
  ordersChangeStatus: 'orders.change_status',
  ordersCancel: 'orders.cancel',
  productsRead: 'products.read',
  productsCreate: 'products.create',
  productsUpdate: 'products.update',
  productsArchive: 'products.archive',
  customersRead: 'customers.read',
  customersCreate: 'customers.create',
  customersUpdate: 'customers.update',
  customersArchive: 'customers.archive',
  employeesManage: 'employees.manage',
  reportsRead: 'reports.read',
} as const;

export type Permission = (typeof permissions)[keyof typeof permissions];
