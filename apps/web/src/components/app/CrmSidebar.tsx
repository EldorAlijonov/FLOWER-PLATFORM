import type { ReactNode } from 'react';
import {
  BarChart3,
  Bell,
  Boxes,
  ChevronsLeft,
  ClipboardList,
  CreditCard,
  Home,
  Package,
  ReceiptText,
  Settings,
  ShoppingCart,
  Users,
  WalletCards,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { useCurrentShop } from '../../lib/current-shop';

const menu = [
  { label: 'Bosh sahifa', to: '/app', icon: Home, end: true },
  { label: 'Savdo', to: '/app/sales', icon: ShoppingCart },
  { label: 'Mahsulotlar', to: '/app/products', icon: Package },
  { label: 'Buyurtmalar', to: '/app/orders', icon: ClipboardList },
  { label: 'Mijozlar', to: '/app/customers', icon: Users },
  { label: "To'lovlar", to: '/app/payments', icon: WalletCards },
  { label: 'Qarzdorlik', to: '/app/debts', icon: CreditCard },
  { label: 'Ombor', to: '/app/inventory', icon: Boxes },
  { label: 'Xarajatlar', to: '/app/expenses', icon: ReceiptText },
  { label: 'Hisobotlar', to: '/app/reports', icon: BarChart3 },
  { label: 'Bildirishnomalar', to: '/app/notifications', icon: Bell },
  { label: 'Xodimlar', to: '/app/employees', icon: Users },
  { label: 'Sozlamalar', to: '/app/settings', icon: Settings },
];

type CrmSidebarProps = {
  onNavigate?: () => void;
  onToggleDesktop?: () => void;
  resizer?: ReactNode;
};

export function CrmSidebar({ onNavigate, onToggleDesktop, resizer }: CrmSidebarProps) {
  const { shop } = useCurrentShop();
  const location = useLocation();

  return (
    <aside className="relative flex h-full w-full flex-col border-r border-ink-200 bg-[#d7e2d9] text-ink-950">
      <div className="grid grid-cols-3" aria-hidden="true">
        <div className="h-1 bg-brand-700" />
        <div className="h-1 bg-petal-600" />
        <div className="h-1 bg-sun-600" />
      </div>
      <div className="flex h-16 items-center justify-between gap-3 border-b border-ink-200 px-5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-wide text-brand-700">
            {shop.name}
          </p>
          <p className="mt-0.5 text-xs text-ink-500">Shop CRM</p>
        </div>
        {onToggleDesktop ? (
          <button
            aria-label="Menyuni yopish"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md border border-ink-200 text-ink-700 hover:bg-[#cbd9ce] lg:flex"
            onClick={onToggleDesktop}
            title="Menyuni yopish"
            type="button"
          >
            <ChevronsLeft aria-hidden="true" size={18} />
            <span className="sr-only">Menyuni yopish</span>
          </button>
        ) : null}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4 text-sm font-medium scrollbar-hidden">
        {menu.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              className={({ isActive }) => {
                const active = item.to.includes('?')
                  ? `${location.pathname}${location.search}` === item.to
                  : isActive && !location.search;

                return `flex items-center gap-3 rounded-md px-3 py-2.5 transition ${
                  active
                    ? 'bg-brand-50 text-brand-800'
                    : 'text-ink-600 hover:bg-ink-100 hover:text-ink-950'
                }`;
              }}
              end={item.end}
              key={item.to}
              onClick={onNavigate}
              to={item.to}
            >
              <Icon aria-hidden="true" className="shrink-0" size={18} />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
      {resizer}
    </aside>
  );
}
