import type { PlatformAuthUser } from '@flower-platform/api-client';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ServiceHeader } from '../components/service/ServiceHeader';
import { ServiceSidebar } from '../components/service/ServiceSidebar';
import { useServiceMenuPreferences } from '../lib/service-menu-preferences';

type ServiceLayoutProps = {
  user: PlatformAuthUser;
  onLogout: () => void;
  loggingOut: boolean;
};

const pageTitles: Record<string, string> = {
  '/service': 'Bosh sahifa',
  '/service/shops': "Do'konlar",
  '/service/shops/new': "Yangi do'kon",
  '/service/notifications': 'Bildirishnomalar',
  '/service/notifications/settings': 'Notification sozlamalari',
  '/service/plans': 'Tariflar / obuna',
  '/service/audit': 'Faollik tarixi',
  '/service/security': 'Xavfsizlik',
  '/service/system': 'Tizim holati',
  '/service/settings': 'Sozlamalar',
};

const MIN_SIDEBAR_WIDTH = 220;
const MAX_SIDEBAR_WIDTH = 420;
const DEFAULT_SIDEBAR_WIDTH = 288;
const SIDEBAR_WIDTH_KEY = 'service-menu-width';

export function ServiceLayout({ user, onLogout, loggingOut }: ServiceLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(readSidebarWidth);
  const { preferences } = useServiceMenuPreferences();
  const location = useLocation();
  const title = useMemo(
    () =>
      pageTitles[location.pathname] ??
      (location.pathname.startsWith('/service/shops/') ? "Do'kon tafsiloti" : 'Service Panel'),
    [location.pathname],
  );
  const sidebarIsRight = preferences.position === 'right';
  const contentOffset = desktopSidebarOpen ? sidebarWidth : 0;

  function startResize(event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = sidebarWidth;

    function resize(moveEvent: PointerEvent) {
      const delta = sidebarIsRight ? startX - moveEvent.clientX : moveEvent.clientX - startX;
      const nextWidth = clamp(startWidth + delta, MIN_SIDEBAR_WIDTH, MAX_SIDEBAR_WIDTH);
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
        <div
          className={`fixed inset-y-0 z-30 hidden lg:block ${sidebarIsRight ? 'right-0' : 'left-0'}`}
          style={{ width: sidebarWidth }}
        >
          <ServiceSidebar
            onToggleDesktop={() => setDesktopSidebarOpen(false)}
            position={preferences.position}
            resizer={
              <button
                aria-label="Menu enini o'zgartirish"
                className={`absolute inset-y-0 z-10 w-2 cursor-col-resize ${
                  sidebarIsRight ? 'left-0' : 'right-0'
                }`}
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

      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="Menyuni yopish"
            className="absolute inset-0 bg-ink-950/40"
            onClick={() => setSidebarOpen(false)}
            type="button"
          />
          <div className="relative h-full max-w-[86vw]">
            <ServiceSidebar onNavigate={() => setSidebarOpen(false)} position={preferences.position} />
          </div>
        </div>
      ) : null}

      <div
        className="flex h-screen flex-col"
        style={{
          paddingLeft: sidebarIsRight ? undefined : contentOffset,
          paddingRight: sidebarIsRight ? contentOffset : undefined,
        }}
      >
        <ServiceHeader
          desktopSidebarOpen={desktopSidebarOpen}
          loggingOut={loggingOut}
          menuPosition={preferences.position}
          onLogout={onLogout}
          onOpenSidebar={() => {
            if (window.matchMedia('(min-width: 1024px)').matches) {
              setDesktopSidebarOpen((current) => !current);
              return;
            }
            setSidebarOpen(true);
          }}
          title={title}
          user={user}
        />
        <main className="scrollbar-hidden flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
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
