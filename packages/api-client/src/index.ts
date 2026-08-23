import type { CrmAdminDashboard } from '@flower-platform/types';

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
  uptimeSeconds: number;
  version: string;
  environment: string;
  lastCheck: string;
};

export type ShopPlan = 'START' | 'BUSINESS' | 'PRO';
export type ShopStatus = 'ACTIVE' | 'BLOCKED' | 'ARCHIVED';
export type SubscriptionStatus = 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
export type NotificationCategory =
  | 'SHOP'
  | 'SUBSCRIPTION'
  | 'SECURITY'
  | 'SYSTEM'
  | 'USER'
  | 'PAYMENT';
export type NotificationStatus = 'all' | 'unread' | 'read' | 'important' | 'archived';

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
  totalShops: number;
  activeShops: number;
  blockedShops: number;
  archivedShops: number;
  expiringSubscriptions: number;
  expiredSubscriptions: number;
  unreadImportantNotifications: number;
  createdLast30Days: number;
  plans: Record<ShopPlan, number>;
  recentShops: PlatformShop[];
  expiringSubscriptionShops: PlatformShop[];
  recentAudit: PlatformAuditLog[];
  importantNotifications: PlatformNotification[];
};

export type PlatformPlans = {
  plans: Array<{
    code: ShopPlan;
    name: string;
    description: string;
    isActive: boolean;
    maxBranches: number;
    maxUsers: number;
    features: string[];
    shopsCount: number;
  }>;
  subscriptionStatuses: Record<SubscriptionStatus, number>;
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
  action?: string;
  shopId?: string;
  from?: string;
  to?: string;
};

export type UpdateShopSubscriptionBody = {
  subscriptionStatus: SubscriptionStatus;
  subscriptionStartAt?: string | null;
  subscriptionEndAt?: string | null;
};

export type ListPlatformShopsQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: ShopStatus;
  plan?: ShopPlan;
  sort?: 'created_desc' | 'created_asc' | 'name_asc' | 'name_desc';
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
      getDashboard(): Promise<CrmAdminDashboard> {
        return createApiClient(options).request<CrmAdminDashboard>('/crm-admin/dashboard');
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

function toQueryString(query: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  }

  const value = params.toString();
  return value ? `?${value}` : '';
}
