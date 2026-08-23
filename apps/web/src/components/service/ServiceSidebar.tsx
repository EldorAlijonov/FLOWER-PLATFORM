import type { ReactNode } from 'react';
import type { ServiceMenuPosition } from '../../lib/service-menu-preferences';
import {
  Activity,
  Bell,
  ChevronsLeft,
  ChevronsRight,
  CreditCard,
  History,
  Home,
  Settings,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';

const navigationItems = [
  { label: 'Bosh sahifa', to: '/service', icon: Home, end: true },
  { label: "Do'konlar", to: '/service/shops', icon: Store },
  { label: 'Bildirishnomalar', to: '/service/notifications', icon: Bell },
  { label: 'Tariflar / obuna', to: '/service/plans', icon: CreditCard },
  { label: 'Faollik tarixi', to: '/service/audit', icon: History },
  { label: 'Xavfsizlik', to: '/service/security', icon: ShieldCheck },
  { label: 'Tizim holati', to: '/service/system', icon: Activity },
  { label: 'Sozlamalar', to: '/service/settings', icon: Settings },
];

type ServiceSidebarProps = {
  onNavigate?: () => void;
  onToggleDesktop?: () => void;
  position?: ServiceMenuPosition;
  resizer?: ReactNode;
};

export function ServiceSidebar({ onNavigate, onToggleDesktop, position = 'left', resizer }: ServiceSidebarProps) {
  const location = useLocation();
  const CollapseIcon = position === 'right' ? ChevronsRight : ChevronsLeft;

  return (
    <aside
      className={`relative flex h-full w-full flex-col bg-[#d7e2d9] ${
        position === 'right' ? 'border-l border-ink-200' : 'border-r border-ink-200'
      }`}
    >
      <div className="grid grid-cols-3" aria-hidden="true">
        <div className="h-1 bg-brand-700" />
        <div className="h-1 bg-petal-600" />
        <div className="h-1 bg-sun-600" />
      </div>
      <div className="flex h-16 items-center justify-between gap-3 border-b border-ink-200 px-5">
        <div>
          <p className="text-sm font-semibold tracking-wide text-brand-700">FLOWER PLATFORM</p>
          <p className="mt-0.5 text-xs text-ink-500">Service Panel</p>
        </div>
        {onToggleDesktop ? (
          <button
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md border border-ink-200 text-ink-700 hover:bg-[#cbd9ce] lg:flex"
            onClick={onToggleDesktop}
            title="Menyuni yopish"
            type="button"
          >
            <CollapseIcon aria-hidden="true" size={18} />
            <span className="sr-only">Menyuni yopish</span>
          </button>
        ) : null}
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4 text-sm font-medium">
        {navigationItems.map((item) => {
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
