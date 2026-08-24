import { createBrowserRouter } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  ReceiptText,
  Settings,
  ShoppingCart,
  Users,
  WalletCards,
} from 'lucide-react';
import { ChangePasswordPage } from '../pages/change-password-page';
import { LoginPage } from '../pages/login-page';
import { CrmDashboardPage } from '../pages/app/CrmDashboardPage';
import { CrmPlaceholderPage } from '../pages/app/CrmPlaceholderPage';
import { CustomersPage } from '../pages/app/CustomersPage';
import { OrdersPage } from '../pages/app/OrdersPage';
import { ProductsPage } from '../pages/app/ProductsPage';
import { ServiceAuditPage } from '../pages/service/ServiceAuditPage';
import { ServiceCreateShopPage } from '../pages/service/ServiceCreateShopPage';
import { ServiceDashboardPage } from '../pages/service/ServiceDashboardPage';
import { ServiceNotificationSettingsPage } from '../pages/service/ServiceNotificationSettingsPage';
import { ServiceNotificationsPage } from '../pages/service/ServiceNotificationsPage';
import { ServicePlansPage } from '../pages/service/ServicePlansPage';
import { ServiceSecurityPage } from '../pages/service/ServiceSecurityPage';
import { ServiceSettingsPage } from '../pages/service/ServiceSettingsPage';
import { ServiceShopDetailPage } from '../pages/service/ServiceShopDetailPage';
import { ServiceShopsPage } from '../pages/service/ServiceShopsPage';
import { ServiceSystemPage } from '../pages/service/ServiceSystemPage';
import { ProtectedServiceRoute, ProtectedShopRoute } from './protected-routes';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <ProtectedShopRoute />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/change-password',
    element: <ChangePasswordPage />,
  },
  {
    path: '/app',
    element: <ProtectedShopRoute />,
    children: [
      {
        index: true,
        element: <CrmDashboardPage />,
      },
      {
        path: 'products',
        element: <ProductsPage />,
      },
      {
        path: 'customers',
        element: <CustomersPage />,
      },
      {
        path: 'orders',
        element: <OrdersPage />,
      },
      {
        path: 'sales',
        element: (
          <CrmPlaceholderPage
            description="Sale yakunlangan savdo oqimi uchun ajratiladi. Order va Sale aralashtirilmaydi."
            icon={ShoppingCart}
            title="Savdo"
          />
        ),
      },
      {
        path: 'debts',
        element: (
          <CrmPlaceholderPage
            description="To'lovlar va qarzdorlik keyingi debt/payment modulida shop scope bilan quriladi."
            icon={WalletCards}
            title="To'lovlar va qarzdorlik"
          />
        ),
      },
      {
        path: 'inventory',
        element: (
          <CrmPlaceholderPage
            description="Inventory oddiy stock raqam emas, kelajakda InventoryMovement ledger modeli bilan ishlaydi."
            icon={Boxes}
            title="Ombor"
          />
        ),
      },
      {
        path: 'expenses',
        element: (
          <CrmPlaceholderPage
            description="Xarajatlar moduli shop darajasida kiritish, ko'rish va reportlarga ulash uchun tayyorlanadi."
            icon={ReceiptText}
            title="Xarajatlar"
          />
        ),
      },
      {
        path: 'reports',
        element: (
          <CrmPlaceholderPage
            description="Hisobotlar real CRM modullari ulangandan keyin orders, sales, debts va inventorydan yig'iladi."
            icon={BarChart3}
            title="Hisobotlar"
          />
        ),
      },
      {
        path: 'notifications',
        element: (
          <CrmPlaceholderPage
            description="Shop-scoped Notification Center uchun bell, badge va dropdown foundation tayyor."
            icon={Bell}
            title="Bildirishnomalar"
          />
        ),
      },
      {
        path: 'staff',
        element: (
          <CrmPlaceholderPage
            description="Staff va permission boshqaruvi OWNER tomonidan sozlanadigan modelga tayyorlanadi."
            icon={Users}
            title="Xodimlar"
          />
        ),
      },
      {
        path: 'settings',
        element: (
          <CrmPlaceholderPage
            description="Do'kon sozlamalari va xavfsizlik boshqaruvi backend permission guard bilan himoyalanadi."
            icon={Settings}
            title="Sozlamalar"
          />
        ),
      },
    ],
  },
  {
    path: '/service',
    element: <ProtectedServiceRoute />,
    children: [
      {
        index: true,
        element: <ServiceDashboardPage />,
      },
      {
        path: 'shops',
        element: <ServiceShopsPage />,
      },
      {
        path: 'shops/new',
        element: <ServiceCreateShopPage />,
      },
      {
        path: 'shops/:id',
        element: <ServiceShopDetailPage />,
      },
      {
        path: 'plans',
        element: <ServicePlansPage />,
      },
      {
        path: 'notifications',
        element: <ServiceNotificationsPage />,
      },
      {
        path: 'notifications/settings',
        element: <ServiceNotificationSettingsPage />,
      },
      {
        path: 'audit',
        element: <ServiceAuditPage />,
      },
      {
        path: 'security',
        element: <ServiceSecurityPage />,
      },
      {
        path: 'system',
        element: <ServiceSystemPage />,
      },
      {
        path: 'settings',
        element: <ServiceSettingsPage />,
      },
    ],
  },
]);
