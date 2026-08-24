export type ShopRequestUser = {
  id: string;
  login: string;
  fullName: string;
  role: string;
  shopId: string;
  shopName: string;
  shopPlan?: string;
  shopStatus?: string;
  sessionId?: string;
  mustChangePassword?: boolean;
  permissions: string[];
};

export type PlatformRequestUser = {
  id: string;
  login: string;
  role: string;
  sessionId?: string;
};

export type AuthenticatedRequest = {
  user?: ShopRequestUser;
  platformUser?: PlatformRequestUser;
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
};

export type SessionRequestContext = {
  ip?: string;
  userAgent?: string;
};

export type CookieResponse = {
  setHeader: (name: string, value: string | string[]) => void;
};
