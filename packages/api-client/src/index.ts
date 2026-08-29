export type ApiClientOptions = {
  baseUrl: string;
};

export function getNotificationsEventUrl(baseUrl: string) {
  return `${baseUrl}/v1/platform/notifications/events`;
}

export type PlatformAuthUser = {
  id: string;
  login: string;
  accountType: 'PLATFORM';
  role: 'PLATFORM_SUPER_ADMIN';
};

export type ShopAuthUser = {
  id: string;
  fullName: string;
  login: string;
  accountType: 'SHOP';
  role: 'OWNER' | 'MANAGER' | 'STAFF';
  shopId: string;
  shopName: string;
  mustChangePassword?: boolean;
  permissions?: string[];
};

export type AuthUser = PlatformAuthUser | ShopAuthUser;

export type LoginResponse = {
  user: AuthUser;
  redirectTo: '/service' | '/app' | '/change-password';
};

export type PlatformProfiles = {
  platformUsers: Array<{
    id: string;
    login: string;
    role: string;
    status: string;
    lastLoginAt: string | null;
    createdAt: string;
  }>;
  shopUsers: Array<{
    id: string;
    fullName: string;
    login: string;
    role: string;
    status: string;
    shopId: string;
    shopName: string;
    shopStatus: string;
    lastLoginAt: string | null;
    createdAt: string;
  }>;
  sessions: Array<{
    scope: string;
    status: string;
    count: number;
  }>;
};

export type PlatformProfileResponse = {
  user: PlatformAuthUser;
};

export type PlatformSecurityResponse = {
  sessions: Array<{
    id: string;
    status: string;
    expiresAt: string;
    revokedAt: string | null;
    ipAddress: string | null;
    userAgent: string | null;
    lastSeenAt: string | null;
    createdAt: string;
    current: boolean;
  }>;
};

export type PlatformSecurityCenter = {
  sessions: Array<{
    id: string;
    status: string;
    ipAddress: string | null;
    userAgent: string | null;
    deviceName: string;
    lastSeenAt: string | null;
    expiresAt: string;
    revokedAt: string | null;
    createdAt: string;
    current: boolean;
  }>;
  failedLogins: Array<{
    id: string;
    action: string;
    login: string;
    ipAddress: string | null;
    reason: string | null;
    createdAt: string;
  }>;
  blockedShops: number;
  securityNotifications: PlatformNotification[];
};

export type PlatformSystemHealth = {
  status: 'HEALTHY' | 'DEGRADED' | 'DOWN';
  api: 'UP' | 'DOWN';
  database: 'UP' | 'DOWN';
  notifications: 'UP' | 'DOWN';
  apiLatencyMs: number;
  databaseLatencyMs: number | null;
  uptimeSeconds: number;
  version: string;
  environment: string;
  lastCheck: string;
};

export type ShopPlan = 'START' | 'BUSINESS' | 'PRO';
export type ShopStatus = 'ACTIVE' | 'BLOCKED' | 'ARCHIVED';
export type SubscriptionStatus = 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'SECURITY';
export type NotificationCategory =
  | 'SHOP'
  | 'SUBSCRIPTION'
  | 'SECURITY'
  | 'SYSTEM'
  | 'USER'
  | 'PAYMENT';
export type NotificationStatus = 'all' | 'unread' | 'read' | 'important' | 'archived';

export type ShopPermission =
  | 'products.read'
  | 'products.create'
  | 'products.update'
  | 'products.archive'
  | 'customers.read'
  | 'customers.create'
  | 'customers.update'
  | 'customers.archive'
  | 'orders.read'
  | 'orders.create'
  | 'orders.update'
  | 'orders.change_status'
  | 'orders.cancel'
  | 'sales.create'
  | 'sales.read'
  | 'sales.refund'
  | 'inventory.read'
  | 'inventory.adjust'
  | 'debts.read'
  | 'debts.manage'
  | 'payments.read'
  | 'payments.create'
  | 'expenses.read'
  | 'expenses.create'
  | 'notifications.read'
  | 'notifications.manage'
  | 'employees.read'
  | 'employees.manage'
  | 'reports.read'
  | 'staff.manage'
  | 'settings.manage';

export type CrmContext = {
  shop: {
    id: string;
    name: string;
    plan: ShopPlan;
    status: ShopStatus;
  };
  currentUser: {
    id: string;
    fullName: string;
    login: string;
    role: 'OWNER' | 'MANAGER' | 'STAFF';
  };
  permissions: ShopPermission[];
};

export type CrmDashboard = {
  shop: {
    id: string;
    name: string;
    status: ShopStatus;
  };
  metrics: {
    todaySales: number;
    todayOrders: number;
    preparingOrders: number;
    readyOrders: number;
    totalDebt: number;
    todayExpenses: number;
    lowStockProducts: number;
  };
  blocks: {
    todayOrders: DashboardOrder[];
    upcomingOrders: DashboardOrder[];
    indebtedCustomers: unknown[];
    lowStockProducts: unknown[];
    recentSales: unknown[];
    importantNotifications: unknown[];
  };
};

export type OrderStatus =
  | 'NEW'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED';

export type FulfillmentType = 'PICKUP' | 'DELIVERY';
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'ONLINE' | 'OTHER';
export type DebtStatus = 'OPEN' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';
export type SaleStatus = 'COMPLETED' | 'CANCELLED' | 'REFUNDED';
export type ExpenseStatus = 'ACTIVE' | 'CANCELLED';
export type InventoryMovementType =
  | 'PURCHASE'
  | 'SALE'
  | 'RETURN'
  | 'ADJUSTMENT'
  | 'WASTE'
  | 'RESERVATION'
  | 'RESERVATION_RELEASE';

export type PaymentStatus = 'COMPLETED' | 'CANCELLED';
export type ShopNotificationEvent =
  | 'NEW_ORDER'
  | 'ORDER_DUE'
  | 'ORDER_READY'
  | 'LOW_STOCK'
  | 'DEBT_DUE'
  | 'PAYMENT_RECEIVED'
  | 'SECURITY'
  | 'SYSTEM';
export type ShopNotificationStatus = 'all' | 'unread' | 'read' | 'archived';
export type EmployeeStatus = 'ACTIVE' | 'DISABLED';
export type ExpenseCategory =
  | 'FLOWER_PURCHASE'
  | 'PACKAGING'
  | 'DELIVERY'
  | 'SALARY'
  | 'RENT'
  | 'UTILITY'
  | 'MARKETING'
  | 'OTHER';

export type OrderItem = {
  id: string;
  productId: string | null;
  productNameSnapshot: string;
  quantity: string;
  unitPrice: string;
  costPriceSnapshot: string | null;
  lineTotal: string;
  note: string | null;
};

export type Order = {
  id: string;
  shopId: string;
  customerId: string | null;
  orderNumber: string;
  source?: 'CRM' | 'POS' | 'PHONE' | 'TELEGRAM' | 'OTHER';
  status: OrderStatus;
  paymentStatus?: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'REFUNDED';
  fulfillmentType: FulfillmentType;
  scheduledAt: string;
  deliveryAddress: string | null;
  subtotal: string;
  discount: string;
  deliveryFee?: string;
  total: string;
  paidAmount: string;
  remainingAmount: string;
  note: string | null;
  cancelReason: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  customer: { id: string; name: string; phone: string } | null;
  createdBy: { id: string; fullName: string; login: string };
  items?: OrderItem[];
  allowedTransitions: OrderStatus[];
};

export type DashboardOrder = Pick<
  Order,
  | 'id'
  | 'orderNumber'
  | 'status'
  | 'fulfillmentType'
  | 'scheduledAt'
  | 'total'
  | 'remainingAmount'
  | 'customer'
>;

export type CreateOrderItemInput = {
  productId?: string;
  productNameSnapshot?: string;
  quantity: string;
  unitPrice?: string;
  note?: string;
};

export type CreateOrderInput = {
  customerId?: string | null;
  fulfillmentType: FulfillmentType;
  scheduledAt: string;
  deliveryAddress?: string;
  discount?: string;
  deliveryFee?: string;
  paidAmount?: string;
  note?: string;
  items: CreateOrderItemInput[];
};

export type UpdateOrderInput = Partial<Omit<CreateOrderInput, 'items'>> & {
  items?: CreateOrderItemInput[];
};

export type ListOrdersQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: OrderStatus;
  customerId?: string;
  from?: string;
  to?: string;
  fulfillmentType?: FulfillmentType;
  sortBy?: 'orderNumber' | 'scheduledAt' | 'createdAt' | 'total';
  sortOrder?: 'asc' | 'desc';
};

export type SaleItemInput = {
  productId: string;
  quantity: string;
  unitPrice?: string;
};

export type CreateSaleInput = {
  customerId?: string | null;
  discount?: string;
  paidAmount?: string;
  paymentMethod?: PaymentMethod;
  note?: string;
  dueDate?: string;
  items: SaleItemInput[];
};

export type Sale = {
  id: string;
  shopId: string;
  customerId: string | null;
  userId: string;
  status: SaleStatus;
  subtotal: string;
  discount: string;
  total: string;
  paidAmount: string;
  debtAmount: string;
  paymentMethod: PaymentMethod;
  note: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; name: string; phone: string } | null;
  user: { id: string; fullName: string; login: string };
  items?: Array<{
    id: string;
    productId: string | null;
    productNameSnapshot: string;
    quantity: string;
    unitPrice: string;
    costPriceSnapshot: string | null;
    lineTotal: string;
  }>;
};

export type ListSalesQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: SaleStatus;
  customerId?: string;
  from?: string;
  to?: string;
  sort?: 'newest' | 'oldest' | 'total_desc' | 'total_asc';
};

export type Payment = {
  id: string;
  shopId: string;
  customerId: string | null;
  orderId: string | null;
  saleId: string | null;
  debtId: string | null;
  amount: string;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string | null;
  createdAt: string;
  customer: { id: string; name: string; phone: string } | null;
  createdBy: { id: string; fullName: string; login: string };
};

export type CreatePaymentInput = {
  customerId?: string;
  orderId?: string;
  saleId?: string;
  debtId?: string;
  amount: string;
  method?: PaymentMethod;
  reference?: string;
};

export type ListPaymentsQuery = {
  page?: number;
  limit?: number;
  customerId?: string;
  method?: PaymentMethod;
  from?: string;
  to?: string;
};

export type Debt = {
  id: string;
  shopId: string;
  customerId: string;
  saleId: string | null;
  orderId: string | null;
  originalAmount: string;
  remainingAmount: string;
  status: DebtStatus;
  dueDate: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; name: string; phone: string };
  payments?: Array<Pick<Payment, 'id' | 'amount' | 'method' | 'status' | 'reference' | 'createdAt' | 'createdBy'>>;
};

export type ListDebtsQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: DebtStatus;
  customerId?: string;
  dueBefore?: string;
};

export type InventoryItem = {
  id: string;
  name: string;
  sku: string | null;
  lowStockThreshold: number | null;
  quantityOnHand: string;
  quantityReserved: string;
  availableQuantity: string;
  lowStock: boolean;
  updatedAt: string | null;
};

export type InventoryMovement = {
  id: string;
  productId: string;
  type: InventoryMovementType;
  quantity: string;
  reason: string | null;
  referenceType: string | null;
  referenceId: string | null;
  createdAt: string;
  product: { id: string; name: string; sku: string | null };
  createdBy: { id: string; fullName: string; login: string };
};

export type ListInventoryQuery = {
  page?: number;
  limit?: number;
  q?: string;
  lowStock?: boolean;
};

export type ListInventoryMovementsQuery = {
  page?: number;
  limit?: number;
  productId?: string;
  type?: InventoryMovementType;
};

export type AdjustInventoryInput = {
  productId: string;
  quantity: string;
  reason: string;
};

export type Expense = {
  id: string;
  shopId: string;
  category: ExpenseCategory | string;
  amount: string;
  description: string | null;
  paymentMethod: PaymentMethod;
  status: ExpenseStatus;
  expenseDate: string;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; fullName: string; login: string };
};

export type ExpenseInput = {
  category: ExpenseCategory | string;
  amount: string;
  description?: string;
  paymentMethod?: PaymentMethod;
  expenseDate: string;
};

export type ListExpensesQuery = {
  page?: number;
  limit?: number;
  category?: string;
  status?: ExpenseStatus;
  from?: string;
  to?: string;
};

export type ExpenseListResponse = PaginatedResponse<Expense> & {
  summary: { totalAmount: string };
};

export type ReportSummary = {
  range: { from: string | null; to: string | null };
  totals: {
    revenue: string;
    payments: string;
    debt: string;
    expenses: string;
    grossProfit: string;
    netProfit: string;
    salesCount: number;
    ordersCount: number;
    averageSale: string;
  };
  topProducts: Array<{ name: string; quantity: string; total: string }>;
  paymentMethods: Array<{ method: PaymentMethod; count: number; amount: string }>;
};

export type ShopNotification = {
  id: string;
  shopId: string;
  userId: string | null;
  event: ShopNotificationEvent;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  isArchived: boolean;
  metadata: unknown;
  createdAt: string;
  readAt: string | null;
};

export type ListShopNotificationsQuery = {
  page?: number;
  limit?: number;
  event?: ShopNotificationEvent;
  status?: ShopNotificationStatus;
};

export type Employee = {
  id: string;
  shopId: string;
  fullName: string;
  login: string;
  role: 'OWNER' | 'MANAGER' | 'STAFF';
  status: EmployeeStatus;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EmployeeInput = {
  fullName: string;
  login: string;
  role: 'OWNER' | 'MANAGER' | 'STAFF';
};

export type UpdateEmployeeInput = Partial<Pick<Employee, 'fullName' | 'role' | 'status'>>;

export type ListEmployeesQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: EmployeeStatus;
};

export type ShopSettings = {
  id: string;
  name: string;
  ownerName: string;
  phone: string;
  address: string | null;
  logoUrl: string | null;
  workingHours: unknown;
  plan: ShopPlan;
  status: ShopStatus;
  subscriptionStatus: SubscriptionStatus;
  subscriptionEndAt: string | null;
  updatedAt: string;
};

export type UpdateShopSettingsInput = Partial<{
  name: string;
  phone: string;
  address: string | null;
  logoUrl: string | null;
  workingHours: Record<string, unknown> | null;
}>;

export type CrmNotificationEvent =
  | 'ORDER_CREATED'
  | 'ORDER_DUE_SOON'
  | 'ORDER_READY'
  | 'PAYMENT_RECEIVED'
  | 'DEBT_CREATED'
  | 'DEBT_OVERDUE'
  | 'LOW_STOCK'
  | 'INVENTORY_ADJUSTED';

export type CrmNotificationsResponse = PaginatedResponse<PlatformNotification> & {
  scope: { shopId: string };
  supportedEvents: CrmNotificationEvent[];
};

export type ProductStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
export type ProductUnit = 'PIECE' | 'BOUQUET' | 'BOX' | 'PACK';

export type ProductCategory = {
  id: string;
  shopId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Product = {
  id: string;
  shopId: string;
  categoryId: string;
  name: string;
  description: string | null;
  sku: string | null;
  barcode: string | null;
  salePrice: string;
  costPrice: string;
  unit: ProductUnit;
  status: ProductStatus;
  imageUrl: string | null;
  lowStockThreshold: number | null;
  trackStock: boolean;
  showInTelegramShop: boolean;
  quantityOnHand?: string;
  quantityReserved?: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  category: { id: string; name: string; isActive: boolean };
};

export type ProductCategoryInput = {
  name: string;
  description?: string;
};

export type ProductInput = {
  name: string;
  description?: string;
  categoryId: string;
  sku?: string;
  barcode?: string;
  salePrice: string;
  costPrice: string;
  unit: ProductUnit;
  status: ProductStatus;
  imageUrl?: string;
  lowStockThreshold?: number | null;
  trackStock?: boolean;
  showInTelegramShop?: boolean;
};

export type ListProductsQuery = {
  page?: number;
  limit?: number;
  q?: string;
  categoryId?: string;
  status?: ProductStatus;
  sortBy?: 'name' | 'salePrice' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
};

export type CustomerStatus = 'ACTIVE' | 'ARCHIVED';

export type CustomerSummary = {
  totalOrders: number;
  totalPurchases: string;
  totalDebt: string;
  lastPurchaseAt: string | null;
};

export type Customer = {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  secondaryPhone: string | null;
  address: string | null;
  note: string | null;
  birthday: string | null;
  status: CustomerStatus;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  summary: CustomerSummary;
};

export type CustomerInput = {
  name: string;
  phone: string;
  secondaryPhone?: string;
  address?: string;
  note?: string;
  birthday?: string;
};

export type ListCustomersQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: CustomerStatus;
  sortBy?: 'name' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
};

export type PaginatedResponse<T> = {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type PlatformShop = {
  id: string;
  name: string;
  ownerName: string;
  ownerLogin: string | null;
  phone: string;
  plan: ShopPlan;
  status: ShopStatus;
  subscriptionStatus: SubscriptionStatus;
  subscriptionStartAt: string | null;
  subscriptionEndAt: string | null;
  createdAt: string;
};

export type PlatformShopDetail = PlatformShop & {
  updatedAt: string;
  owner: {
    id: string;
    fullName: string;
    login: string;
    role: 'OWNER' | 'MANAGER' | 'STAFF';
    status: 'ACTIVE' | 'DISABLED';
    mustChangePassword: boolean;
    lastLoginAt: string | null;
  } | null;
  activeSessionCount: number;
  recentAudit: PlatformAuditLog[];
  recentNotifications: PlatformNotification[];
};

export type CreatePlatformShopBody = {
  name: string;
  ownerName: string;
  phone: string;
  login: string;
  plan: ShopPlan;
};

export type UpdatePlatformShopBody = Partial<
  Pick<CreatePlatformShopBody, 'name' | 'ownerName' | 'phone' | 'plan'>
>;

export type CreatePlatformShopResponse = {
  shop: PlatformShop;
  owner: {
    id: string;
    shopId: string;
    fullName: string;
    login: string;
    role: 'OWNER';
    status: 'ACTIVE';
    mustChangePassword: boolean;
  };
  temporaryPassword: string;
};

export type ResetOwnerPasswordResponse = {
  shopId: string;
  ownerLogin: string;
  temporaryPassword: string;
};

export type PlatformDashboard = {
  shops: {
    total: number;
    active: number;
    blocked: number;
    archived: number;
    createdLast30Days: number;
  };
  plans: Record<ShopPlan, number>;
  recentShops: PlatformShop[];
  recentActivity: PlatformAuditLog[];
};

export type PlatformPlans = {
  plans: PlatformPlan[];
  subscriptionStatuses: Record<SubscriptionStatus, number>;
};

export type PlatformPlan = {
  id: string;
  code: string;
  name: string;
  description: string;
  isActive: boolean;
  maxBranches: number;
  maxUsers: number;
  features: string[];
  createdAt: string;
  updatedAt: string;
  shopsCount: number;
};

export type UpsertPlatformPlanBody = {
  code?: string;
  name: string;
  description: string;
  maxBranches: number;
  maxUsers: number;
  features: string[];
  isActive?: boolean;
};

export type PlatformAuditLog = {
  id: string;
  action: string;
  entity: string;
  createdAt: string;
  actor: string;
  shop: { id: string; name: string } | null;
  description: string;
};

export type PlatformAuditAction =
  | 'SHOP_CREATED'
  | 'SHOP_UPDATED'
  | 'SHOP_BLOCKED'
  | 'SHOP_UNBLOCKED'
  | 'SHOP_ARCHIVED'
  | 'SHOP_UNARCHIVED'
  | 'OWNER_PASSWORD_RESET'
  | 'SHOP_SESSIONS_REVOKED'
  | 'SUBSCRIPTION_UPDATED'
  | 'SUBSCRIPTION_CREATED'
  | 'SUBSCRIPTION_CHANGED'
  | 'SUBSCRIPTION_EXTENDED'
  | 'SUBSCRIPTION_SUSPENDED'
  | 'PLAN_CREATED'
  | 'PLAN_UPDATED'
  | 'PLAN_ACTIVATED'
  | 'PLAN_DEACTIVATED'
  | 'PLATFORM_LOGIN_SUCCESS'
  | 'PLATFORM_LOGIN_FAILED'
  | 'PLATFORM_LOGIN_CHANGED'
  | 'PLATFORM_PASSWORD_CHANGED'
  | 'SESSION_REVOKED';

export type PlatformNotification = {
  id: string;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  message: string;
  actionUrl: string | null;
  actionLabel: string | null;
  isRead: boolean;
  isImportant: boolean;
  isArchived: boolean;
  createdAt: string;
  readAt: string | null;
  archivedAt: string | null;
  metadata: unknown;
  shop: { id: string; name: string } | null;
};

export type ListNotificationsQuery = {
  page?: number;
  limit?: number;
  type?: NotificationType;
  category?: NotificationCategory;
  status?: NotificationStatus;
  q?: string;
};

export type NotificationPreference = {
  id: string;
  category: NotificationCategory;
  enabled: boolean;
  locked: boolean;
  updatedAt: string | null;
};

export type ListPlatformAuditQuery = {
  page?: number;
  limit?: number;
  q?: string;
  action?: PlatformAuditAction;
  shopId?: string;
  from?: string;
  to?: string;
  sort?: 'newest' | 'oldest';
};

export type UpdateShopSubscriptionBody = {
  subscriptionStatus: SubscriptionStatus;
  subscriptionStartAt?: string | null;
  subscriptionEndAt?: string | null;
  planCode?: string;
};

export type ListPlatformShopsQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: ShopStatus;
  plan?: ShopPlan;
  subscriptionStatus?: SubscriptionStatus;
  sort?:
    | 'created_desc'
    | 'created_asc'
    | 'name_asc'
    | 'name_desc'
    | 'newest'
    | 'oldest'
    | 'name_az'
    | 'name_za';
};

type LoginBody = {
  login: string;
  password: string;
};

export function createApiClient(options: ApiClientOptions) {
  return {
    async request<T>(path: string, init?: RequestInit): Promise<T> {
      const response = await fetch(`${options.baseUrl}${path}`, {
        credentials: 'include',
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...init?.headers,
        },
      });

      if (!response.ok) {
        let details: unknown;

        try {
          details = await response.json();
        } catch {
          details = undefined;
        }

        const error = new Error(`API request failed with status ${response.status}`);
        Object.assign(error, { status: response.status, details });
        throw error;
      }

      return response.json() as Promise<T>;
    },

    crmAdmin: {
      getContext(): Promise<CrmContext> {
        return createApiClient(options).request<CrmContext>('/v1/crm/context');
      },
      getDashboard(): Promise<CrmDashboard> {
        return createApiClient(options).request<CrmDashboard>('/v1/crm/dashboard');
      },
      listNotifications(): Promise<CrmNotificationsResponse> {
        return createApiClient(options).request<CrmNotificationsResponse>('/v1/crm/notifications');
      },
      unreadNotifications(): Promise<{ count: number; shopId: string }> {
        return createApiClient(options).request('/v1/crm/notifications/unread-count');
      },
    },

    productCategories: {
      list(query: { includeArchived?: boolean } = {}): Promise<{ items: ProductCategory[] }> {
        return createApiClient(options).request(
          `/v1/shop/product-categories${toQueryString(query)}`,
        );
      },
      create(body: ProductCategoryInput): Promise<ProductCategory> {
        return createApiClient(options).request('/v1/shop/product-categories', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
      update(id: string, body: Partial<ProductCategoryInput> & { isActive?: boolean }): Promise<ProductCategory> {
        return createApiClient(options).request(`/v1/shop/product-categories/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      },
      archive(id: string): Promise<ProductCategory> {
        return createApiClient(options).request(`/v1/shop/product-categories/${id}/archive`, {
          method: 'POST',
        });
      },
    },

    products: {
      list(query: ListProductsQuery = {}): Promise<PaginatedResponse<Product>> {
        return createApiClient(options).request(
          `/v1/shop/products${toQueryString(query as Record<string, string | number | boolean | undefined>)}`,
        );
      },
      get(id: string): Promise<Product> {
        return createApiClient(options).request(`/v1/shop/products/${id}`);
      },
      create(body: ProductInput): Promise<Product> {
        return createApiClient(options).request('/v1/shop/products', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
      update(id: string, body: Partial<ProductInput>): Promise<Product> {
        return createApiClient(options).request(`/v1/shop/products/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      },
      archive(id: string): Promise<Product> {
        return createApiClient(options).request(`/v1/shop/products/${id}/archive`, {
          method: 'POST',
        });
      },
      restore(id: string): Promise<Product> {
        return createApiClient(options).request(`/v1/shop/products/${id}/restore`, {
          method: 'POST',
        });
      },
    },

    customers: {
      list(query: ListCustomersQuery = {}): Promise<PaginatedResponse<Customer>> {
        return createApiClient(options).request(
          `/v1/shop/customers${toQueryString(query as Record<string, string | number | boolean | undefined>)}`,
        );
      },
      get(id: string): Promise<Customer> {
        return createApiClient(options).request(`/v1/shop/customers/${id}`);
      },
      create(body: CustomerInput): Promise<Customer> {
        return createApiClient(options).request('/v1/shop/customers', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
      update(id: string, body: Partial<CustomerInput>): Promise<Customer> {
        return createApiClient(options).request(`/v1/shop/customers/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      },
      archive(id: string): Promise<Customer> {
        return createApiClient(options).request(`/v1/shop/customers/${id}/archive`, {
          method: 'POST',
        });
      },
      restore(id: string): Promise<Customer> {
        return createApiClient(options).request(`/v1/shop/customers/${id}/restore`, {
          method: 'POST',
        });
      },
    },

    orders: {
      list(query: ListOrdersQuery = {}): Promise<PaginatedResponse<Order>> {
        return createApiClient(options).request(
          `/v1/shop/orders${toQueryString(query as Record<string, string | number | boolean | undefined>)}`,
        );
      },
      get(id: string): Promise<Order> {
        return createApiClient(options).request(`/v1/shop/orders/${id}`);
      },
      create(body: CreateOrderInput): Promise<Order> {
        return createApiClient(options).request('/v1/shop/orders', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
      update(id: string, body: UpdateOrderInput): Promise<Order> {
        return createApiClient(options).request(`/v1/shop/orders/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      },
      changeStatus(id: string, status: OrderStatus): Promise<Order> {
        return createApiClient(options).request(`/v1/shop/orders/${id}/status`, {
          method: 'POST',
          body: JSON.stringify({ status }),
        });
      },
      cancel(id: string, reason?: string): Promise<Order> {
        return createApiClient(options).request(`/v1/shop/orders/${id}/cancel`, {
          method: 'POST',
          body: JSON.stringify(reason ? { reason } : {}),
        });
      },
    },

    sales: {
      list(query: ListSalesQuery = {}): Promise<PaginatedResponse<Sale>> {
        return createApiClient(options).request(
          `/v1/shop/sales${toQueryString(query as Record<string, string | number | undefined>)}`,
        );
      },
      get(id: string): Promise<Sale> {
        return createApiClient(options).request(`/v1/shop/sales/${id}`);
      },
      create(body: CreateSaleInput): Promise<Sale> {
        return createApiClient(options).request('/v1/shop/sales', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
    },

    payments: {
      list(query: ListPaymentsQuery = {}): Promise<PaginatedResponse<Payment>> {
        return createApiClient(options).request(
          `/v1/shop/payments${toQueryString(query as Record<string, string | number | undefined>)}`,
        );
      },
      create(body: CreatePaymentInput): Promise<Payment> {
        return createApiClient(options).request('/v1/shop/payments', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
    },

    debts: {
      list(query: ListDebtsQuery = {}): Promise<PaginatedResponse<Debt>> {
        return createApiClient(options).request(
          `/v1/shop/debts${toQueryString(query as Record<string, string | number | undefined>)}`,
        );
      },
      get(id: string): Promise<Debt> {
        return createApiClient(options).request(`/v1/shop/debts/${id}`);
      },
    },

    inventory: {
      list(query: ListInventoryQuery = {}): Promise<PaginatedResponse<InventoryItem>> {
        return createApiClient(options).request(
          `/v1/shop/inventory${toQueryString(query as Record<string, string | number | boolean | undefined>)}`,
        );
      },
      movements(query: ListInventoryMovementsQuery = {}): Promise<PaginatedResponse<InventoryMovement>> {
        return createApiClient(options).request(
          `/v1/shop/inventory/movements${toQueryString(query as Record<string, string | number | undefined>)}`,
        );
      },
      adjust(body: AdjustInventoryInput): Promise<InventoryMovement> {
        return createApiClient(options).request('/v1/shop/inventory/adjust', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
    },

    expenses: {
      list(query: ListExpensesQuery = {}): Promise<ExpenseListResponse> {
        return createApiClient(options).request(
          `/v1/shop/expenses${toQueryString(query as Record<string, string | number | undefined>)}`,
        );
      },
      create(body: ExpenseInput): Promise<Expense> {
        return createApiClient(options).request('/v1/shop/expenses', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
      update(id: string, body: Partial<ExpenseInput>): Promise<Expense> {
        return createApiClient(options).request(`/v1/shop/expenses/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      },
      cancel(id: string): Promise<Expense> {
        return createApiClient(options).request(`/v1/shop/expenses/${id}/cancel`, {
          method: 'POST',
        });
      },
    },

    reports: {
      summary(query: { from?: string; to?: string } = {}): Promise<ReportSummary> {
        return createApiClient(options).request(
          `/v1/shop/reports/summary${toQueryString(query)}`,
        );
      },
    },

    shopNotifications: {
      list(query: ListShopNotificationsQuery = {}): Promise<PaginatedResponse<ShopNotification>> {
        return createApiClient(options).request(
          `/v1/shop/notifications${toQueryString(query as Record<string, string | number | undefined>)}`,
        );
      },
      unreadCount(): Promise<{ count: number; shopId: string }> {
        return createApiClient(options).request('/v1/shop/notifications/unread-count');
      },
      markRead(id: string): Promise<ShopNotification> {
        return createApiClient(options).request(`/v1/shop/notifications/${id}/read`, {
          method: 'PATCH',
        });
      },
      archive(id: string): Promise<ShopNotification> {
        return createApiClient(options).request(`/v1/shop/notifications/${id}/archive`, {
          method: 'PATCH',
        });
      },
      markAllRead(): Promise<{ ok: true }> {
        return createApiClient(options).request('/v1/shop/notifications/mark-all-read', {
          method: 'POST',
        });
      },
    },

    employees: {
      list(query: ListEmployeesQuery = {}): Promise<PaginatedResponse<Employee>> {
        return createApiClient(options).request(
          `/v1/shop/employees${toQueryString(query as Record<string, string | number | undefined>)}`,
        );
      },
      create(body: EmployeeInput): Promise<{ employee: Employee; temporaryPassword: string }> {
        return createApiClient(options).request('/v1/shop/employees', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
      update(id: string, body: UpdateEmployeeInput): Promise<Employee> {
        return createApiClient(options).request(`/v1/shop/employees/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      },
      resetPassword(id: string): Promise<{ id: string; login: string; temporaryPassword: string }> {
        return createApiClient(options).request(`/v1/shop/employees/${id}/reset-password`, {
          method: 'POST',
        });
      },
    },

    shopSettings: {
      get(): Promise<ShopSettings> {
        return createApiClient(options).request('/v1/shop/settings');
      },
      update(body: UpdateShopSettingsInput): Promise<ShopSettings> {
        return createApiClient(options).request('/v1/shop/settings', {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      },
    },

    auth: {
      login(body: LoginBody): Promise<LoginResponse> {
        return createApiClient(options).request('/v1/auth/login', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
      me(): Promise<LoginResponse> {
        return createApiClient(options).request('/v1/auth/me');
      },
      logout(): Promise<{ ok: true }> {
        return createApiClient(options).request('/v1/auth/logout', { method: 'POST' });
      },
      changePassword(body: {
        newPassword: string;
        confirmPassword: string;
      }): Promise<{ ok: true; redirectTo: '/app' }> {
        return createApiClient(options).request('/v1/auth/change-password', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
    },

    platformAuth: {
      profiles(): Promise<PlatformProfiles> {
        return createApiClient(options).request('/v1/platform/auth/profiles');
      },
      profile(): Promise<PlatformProfileResponse> {
        return createApiClient(options).request('/v1/platform/auth/profile');
      },
      security(): Promise<PlatformSecurityResponse> {
        return createApiClient(options).request('/v1/platform/auth/security');
      },
      changePassword(body: {
        currentPassword: string;
        newPassword: string;
        confirmPassword: string;
      }): Promise<{ ok: true }> {
        return createApiClient(options).request('/v1/platform/auth/change-password', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
      changeLogin(body: {
        login: string;
        currentPassword: string;
      }): Promise<PlatformProfileResponse> {
        return createApiClient(options).request('/v1/platform/auth/change-login', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
    },

    platformShops: {
      list(query: ListPlatformShopsQuery = {}): Promise<PaginatedResponse<PlatformShop>> {
        return createApiClient(options).request(
          `/v1/platform/shops${toQueryString(query as Record<string, string | number | undefined>)}`,
        );
      },
      get(id: string): Promise<PlatformShopDetail> {
        return createApiClient(options).request(`/v1/platform/shops/${id}`);
      },
      create(body: CreatePlatformShopBody): Promise<CreatePlatformShopResponse> {
        return createApiClient(options).request('/v1/platform/shops', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
      update(id: string, body: UpdatePlatformShopBody): Promise<PlatformShop> {
        return createApiClient(options).request(`/v1/platform/shops/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      },
      updateSubscription(
        id: string,
        body: UpdateShopSubscriptionBody,
      ): Promise<PlatformShop> {
        return createApiClient(options).request(`/v1/platform/shops/${id}/subscription`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      },
      block(id: string): Promise<PlatformShopDetail> {
        return createApiClient(options).request(`/v1/platform/shops/${id}/block`, {
          method: 'POST',
        });
      },
      unblock(id: string): Promise<PlatformShopDetail> {
        return createApiClient(options).request(`/v1/platform/shops/${id}/unblock`, {
          method: 'POST',
        });
      },
      resetOwnerPassword(id: string): Promise<ResetOwnerPasswordResponse> {
        return createApiClient(options).request(`/v1/platform/shops/${id}/reset-owner-password`, {
          method: 'POST',
        });
      },
      revokeSessions(id: string): Promise<{ ok: true; revoked: number }> {
        return createApiClient(options).request(`/v1/platform/shops/${id}/revoke-sessions`, {
          method: 'POST',
        });
      },
      delete(id: string): Promise<{ ok: true }> {
        return createApiClient(options).request(`/v1/platform/shops/${id}`, { method: 'DELETE' });
      },
      archive(id: string): Promise<{ ok: true }> {
        return createApiClient(options).request(`/v1/platform/shops/${id}/archive`, {
          method: 'POST',
        });
      },
      unarchive(id: string): Promise<PlatformShopDetail> {
        return createApiClient(options).request(`/v1/platform/shops/${id}/unarchive`, {
          method: 'POST',
        });
      },
    },

    platformDashboard: {
      get(): Promise<PlatformDashboard> {
        return createApiClient(options).request('/v1/platform/dashboard');
      },
    },

    platformPlans: {
      list(): Promise<PlatformPlans> {
        return createApiClient(options).request('/v1/platform/plans');
      },
      create(body: UpsertPlatformPlanBody & { code: string }): Promise<PlatformPlan> {
        return createApiClient(options).request('/v1/platform/plans', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      },
      update(code: string, body: Partial<UpsertPlatformPlanBody>): Promise<PlatformPlan> {
        return createApiClient(options).request(`/v1/platform/plans/${code}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      },
      activate(code: string): Promise<PlatformPlan> {
        return createApiClient(options).request(`/v1/platform/plans/${code}/activate`, {
          method: 'POST',
        });
      },
      deactivate(code: string): Promise<PlatformPlan> {
        return createApiClient(options).request(`/v1/platform/plans/${code}/deactivate`, {
          method: 'POST',
        });
      },
    },

    platformSecurity: {
      get(): Promise<PlatformSecurityCenter> {
        return createApiClient(options).request('/v1/platform/security');
      },
      revokeSession(id: string): Promise<{ ok: true; revoked: number }> {
        return createApiClient(options).request(`/v1/platform/security/sessions/${id}/revoke`, {
          method: 'POST',
        });
      },
      revokeOtherSessions(): Promise<{ ok: true; revoked: number }> {
        return createApiClient(options).request('/v1/platform/security/sessions/revoke-others', {
          method: 'POST',
        });
      },
    },

    platformSystem: {
      health(): Promise<PlatformSystemHealth> {
        return createApiClient(options).request('/v1/platform/system/health');
      },
    },

    platformAudit: {
      list(query: ListPlatformAuditQuery = {}): Promise<PaginatedResponse<PlatformAuditLog>> {
        return createApiClient(options).request(
          `/v1/platform/audit${toQueryString(query as Record<string, string | number | undefined>)}`,
        );
      },
      deleteSelected(ids: string[]): Promise<{ ok: true; deleted: number }> {
        return createApiClient(options).request('/v1/platform/audit/bulk', {
          method: 'DELETE',
          body: JSON.stringify({ ids }),
        });
      },
      clear(): Promise<{ ok: true; deleted: number }> {
        return createApiClient(options).request('/v1/platform/audit/clear', {
          method: 'DELETE',
        });
      },
    },

    notifications: {
      list(query: ListNotificationsQuery = {}): Promise<PaginatedResponse<PlatformNotification>> {
        return createApiClient(options).request(
          `/v1/platform/notifications${toQueryString(query as Record<string, string | number | undefined>)}`,
        );
      },
      unreadCount(): Promise<{ count: number }> {
        return createApiClient(options).request('/v1/platform/notifications/unread-count');
      },
      markRead(id: string): Promise<PlatformNotification> {
        return createApiClient(options).request(`/v1/platform/notifications/${id}/read`, {
          method: 'PATCH',
        });
      },
      markUnread(id: string): Promise<PlatformNotification> {
        return createApiClient(options).request(`/v1/platform/notifications/${id}/unread`, {
          method: 'PATCH',
        });
      },
      setImportant(id: string, isImportant?: boolean): Promise<PlatformNotification> {
        return createApiClient(options).request(`/v1/platform/notifications/${id}/important`, {
          method: 'PATCH',
          body: JSON.stringify(isImportant === undefined ? {} : { isImportant }),
        });
      },
      archive(id: string): Promise<PlatformNotification> {
        return createApiClient(options).request(`/v1/platform/notifications/${id}/archive`, {
          method: 'PATCH',
        });
      },
      delete(id: string): Promise<{ ok: true }> {
        return createApiClient(options).request(`/v1/platform/notifications/${id}`, {
          method: 'DELETE',
        });
      },
      clear(): Promise<{ ok: true; deleted: number }> {
        return createApiClient(options).request('/v1/platform/notifications/clear', {
          method: 'DELETE',
        });
      },
      markAllRead(): Promise<{ ok: true }> {
        return createApiClient(options).request('/v1/platform/notifications/mark-all-read', {
          method: 'POST',
        });
      },
      preferences(): Promise<{ items: NotificationPreference[] }> {
        return createApiClient(options).request('/v1/platform/notifications/preferences');
      },
      updatePreference(
        category: NotificationCategory,
        enabled: boolean,
      ): Promise<NotificationPreference> {
        return createApiClient(options).request(
          `/v1/platform/notifications/preferences/${category}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ enabled }),
          },
        );
      },
    },
  };
}

function toQueryString(query: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }

  const value = params.toString();
  return value ? `?${value}` : '';
}
