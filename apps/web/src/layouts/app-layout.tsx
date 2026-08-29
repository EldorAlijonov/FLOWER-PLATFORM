import type { PointerEvent as ReactPointerEvent } from 'react';
import { LogOut, Menu } from 'lucide-react';
import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { CrmNotificationBell } from '../components/app/CrmNotificationBell';
import { CrmSidebar } from '../components/app/CrmSidebar';
import { useCurrentShop } from '../lib/current-shop';

type AppLayoutProps = {
  onLogout: () => void;
  loggingOut: boolean;
};

const MIN_SIDEBAR_WIDTH = 220;
const MAX_SIDEBAR_WIDTH = 420;
const DEFAULT_SIDEBAR_WIDTH = 288;
const SIDEBAR_WIDTH_KEY = 'crm-menu-width';

export function AppLayout({ onLogout, loggingOut }: AppLayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(readSidebarWidth);
  const { shop, currentUser } = useCurrentShop();
  const location = useLocation();
  const contentOffset = desktopSidebarOpen ? sidebarWidth : 0;
  const pageTitle = getAppPageTitle(location.pathname);

  function startResize(event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = sidebarWidth;

    function resize(moveEvent: PointerEvent) {
      const nextWidth = clamp(startWidth + moveEvent.clientX - startX, MIN_SIDEBAR_WIDTH, MAX_SIDEBAR_WIDTH);
      setSidebarWidth(nextWidth);
      window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(nextWidth));
    }

    function stopResize() {
      window.removeEventListener('pointermove', resize);
      window.removeEventListener('pointerup', stopResize);
    }

    window.addEventListener('pointermove', resize);
    window.addEventListener('pointerup', stopResize);
  }

  return (
    <div className="h-screen overflow-hidden bg-[#cbd9ce] text-ink-950">
      {desktopSidebarOpen ? (
        <div className="fixed inset-y-0 left-0 z-30 hidden lg:block" style={{ width: sidebarWidth }}>
          <CrmSidebar
            onToggleDesktop={() => setDesktopSidebarOpen(false)}
            resizer={
              <button
                aria-label="Menu enini o'zgartirish"
                className="absolute inset-y-0 right-0 z-10 w-2 cursor-col-resize"
                onPointerDown={startResize}
                title="Menu enini o'zgartirish"
                type="button"
              >
                <span className="mx-auto block h-full w-px bg-ink-200 transition hover:bg-brand-700" />
              </button>
            }
          />
        </div>
      ) : null}

      {drawerOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="Menyuni yopish"
            className="absolute inset-0 bg-ink-950/40"
            onClick={() => setDrawerOpen(false)}
            type="button"
          />
          <div className="relative h-full max-w-[86vw] shadow-2xl">
            <CrmSidebar onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex h-screen flex-col" style={{ paddingLeft: contentOffset }}>
        <header className="sticky top-0 z-20 border-b border-ink-200 bg-[#dfe8df]/95 backdrop-blur">
          <div className="grid grid-cols-3" aria-hidden="true">
            <div className="h-1 bg-brand-700" />
            <div className="h-1 bg-petal-600" />
            <div className="h-1 bg-sun-600" />
          </div>
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                aria-label="Menyuni ochish"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-ink-200 text-ink-700"
                onClick={() => {
                  if (window.matchMedia('(min-width: 1024px)').matches) {
                    setDesktopSidebarOpen((current) => !current);
                    return;
                  }
                  setDrawerOpen(true);
                }}
                type="button"
              >
                <Menu aria-hidden="true" size={19} />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-950">{pageTitle}</p>
                <p className="truncate text-xs text-ink-500">{shop.name}</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <CrmNotificationBell />
              <div className="hidden min-w-0 text-right sm:block">
                <p className="truncate text-sm font-semibold text-ink-950">
                  {currentUser.fullName}
                </p>
                <p className="text-xs font-semibold text-brand-700">{currentUser.role}</p>
              </div>
              <button
                aria-label="Chiqish"
                className="flex h-10 w-10 items-center justify-center rounded-md border border-ink-200 text-ink-700 hover:bg-[#cbd9ce] disabled:opacity-60"
                disabled={loggingOut}
                onClick={onLogout}
                type="button"
              >
                <LogOut aria-hidden="true" size={18} />
              </button>
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function readSidebarWidth() {
  if (typeof window === 'undefined') return DEFAULT_SIDEBAR_WIDTH;

  const stored = Number(window.localStorage.getItem(SIDEBAR_WIDTH_KEY));
  if (!Number.isFinite(stored)) return DEFAULT_SIDEBAR_WIDTH;

  return clamp(stored, MIN_SIDEBAR_WIDTH, MAX_SIDEBAR_WIDTH);
}

function getAppPageTitle(pathname: string) {
  if (pathname === '/app') return 'Bosh sahifa';
  if (pathname.startsWith('/app/sales')) return 'Savdo';
  if (pathname.startsWith('/app/products')) return 'Mahsulotlar';
  if (pathname.startsWith('/app/orders')) return 'Buyurtmalar';
  if (pathname.startsWith('/app/customers')) return 'Mijozlar';
  if (pathname.startsWith('/app/payments')) return "To'lovlar";
  if (pathname.startsWith('/app/debts')) return 'Qarzdorlik';
  if (pathname.startsWith('/app/inventory')) return 'Ombor';
  if (pathname.startsWith('/app/expenses')) return 'Xarajatlar';
  if (pathname.startsWith('/app/reports')) return 'Hisobotlar';
  if (pathname.startsWith('/app/notifications')) return 'Bildirishnomalar';
  if (pathname.startsWith('/app/employees')) return 'Xodimlar';
  if (pathname.startsWith('/app/settings')) return 'Sozlamalar';
  return 'Shop CRM';
}
