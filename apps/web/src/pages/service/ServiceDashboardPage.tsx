import type { PlatformAuditLog, PlatformShop } from '@flower-platform/api-client';
import { useQuery } from '@tanstack/react-query';
import { Archive, CalendarPlus, CircleDot, Store, StoreIcon, TriangleAlert } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../components/notifications/ToastProvider';
import { ServiceStatCard } from '../../components/service/ServiceStatCard';
import { ShopStatusBadge } from '../../components/service/ShopStatusBadge';
import { apiClient } from '../../lib/api-client';

export function ServiceDashboardPage() {
  const toast = useToast();
  const dashboardQuery = useQuery({
    queryKey: ['service-dashboard'],
    queryFn: () => apiClient.platformDashboard.get(),
    retry: false,
  });

  useEffect(() => {
    if (dashboardQuery.isError) {
      toast.error({ title: "Dashboard ma'lumotlarini yuklab bo'lmadi." });
    }
  }, [dashboardQuery.isError, toast]);

  if (dashboardQuery.isLoading) {
    return <DashboardSkeleton />;
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return <DashboardError onRetry={() => void dashboardQuery.refetch()} />;
  }

  const dashboard = dashboardQuery.data;
  const hasNoShops = dashboard.shops.total === 0;
  const stats = [
    {
      title: "Jami do'konlar",
      value: String(dashboard.shops.total),
      subtitle: "Platformadagi barcha do'konlar",
      icon: Store,
      to: '/service/shops',
    },
    {
      title: "Faol do'konlar",
      value: String(dashboard.shops.active),
      subtitle: "Hozir ishlayotgan do'konlar",
      icon: StoreIcon,
      to: '/service/shops?status=ACTIVE',
    },
    {
      title: "Bloklangan do'konlar",
      value: String(dashboard.shops.blocked),
      subtitle: "Kirish cheklangan do'konlar",
      icon: TriangleAlert,
      to: '/service/shops?status=BLOCKED',
    },
    {
      title: "Arxivlangan do'konlar",
      value: String(dashboard.shops.archived),
      subtitle: "Faol ro'yxatdan chiqarilganlar",
      icon: Archive,
      to: '/service/shops?status=ARCHIVED',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <ServiceStatCard key={stat.title} {...stat} />
        ))}
      </section>

      <section className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <ServiceStatCard
          icon={CalendarPlus}
          subtitle="Oxirgi 30 kunda yaratilgan do'konlar"
          title="30 kun ichida"
          to="/service/shops?sort=created_desc"
          value={`+${dashboard.shops.createdLast30Days}`}
        />
        <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink-950">Tariflar bo'yicha</h2>
              <p className="mt-1 text-sm text-ink-500">
                Shop modelidagi mavjud plan qiymatlari asosida.
              </p>
            </div>
            <Link
              className="text-sm font-semibold text-brand-700 hover:text-brand-800"
              to="/service/shops"
            >
              Ko'rish
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {(['START', 'BUSINESS', 'PRO'] as const).map((plan) => (
              <div className="rounded-md border border-ink-200 bg-[#d7e2d9] p-3" key={plan}>
                <p className="text-xs font-semibold text-ink-500">{plan}</p>
                <p className="mt-2 text-2xl font-semibold text-ink-950">
                  {dashboard.plans[plan]}
                </p>
              </div>
            ))}
          </div>
        </section>
      </section>

      {hasNoShops ? <EmptyDashboard /> : null}

      <section className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <RecentShops shops={dashboard.recentShops} />
        <RecentActivity logs={dashboard.recentActivity} />
      </section>
    </div>
  );
}

function RecentShops({ shops }: { shops: PlatformShop[] }) {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-ink-200 px-4 py-4 sm:px-5">
        <div>
          <h2 className="text-base font-semibold text-ink-950">Oxirgi yaratilgan do'konlar</h2>
          <p className="mt-1 text-sm text-ink-500">Eng yangi 10 ta shop.</p>
        </div>
        <Link className="text-sm font-semibold text-brand-700 hover:text-brand-800" to="/service/shops">
          Barchasi
        </Link>
      </div>
      <div className="divide-y divide-ink-100">
        {shops.map((shop) => (
          <Link
            className="grid gap-3 px-4 py-4 text-sm transition hover:bg-[#f2f7f1] focus:outline-none focus:ring-4 focus:ring-brand-100 sm:grid-cols-[minmax(0,1.4fr)_0.7fr_0.8fr_0.8fr] sm:items-center sm:px-5"
            key={shop.id}
            to={`/service/shops/${shop.id}`}
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink-950">{shop.name}</p>
              <p className="mt-1 truncate text-xs text-ink-500">{shop.ownerName}</p>
            </div>
            <p className="font-medium text-ink-700">{shop.plan}</p>
            <ShopStatusBadge status={shop.status} />
            <p className="text-ink-600">{formatDate(shop.createdAt)}</p>
          </Link>
        ))}
        {shops.length === 0 ? (
          <p className="p-4 text-sm text-ink-500">Hozircha do'konlar mavjud emas.</p>
        ) : null}
      </div>
    </section>
  );
}

function RecentActivity({ logs }: { logs: PlatformAuditLog[] }) {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
      <div className="border-b border-ink-200 px-4 py-4 sm:px-5">
        <h2 className="text-base font-semibold text-ink-950">So'nggi amallar</h2>
        <p className="mt-1 text-sm text-ink-500">Oxirgi audit eventlari.</p>
      </div>
      <div className="divide-y divide-ink-100">
        {logs.map((log) => (
          <Link
            className="grid gap-3 px-4 py-4 text-sm transition hover:bg-[#f2f7f1] focus:outline-none focus:ring-4 focus:ring-brand-100 sm:grid-cols-[1.5rem_minmax(0,1fr)]"
            key={log.id}
            to={log.shop ? `/service/shops/${log.shop.id}` : `/service/audit?action=${log.action}`}
          >
            <CircleDot aria-hidden="true" className="mt-0.5 text-brand-700" size={16} />
            <div className="min-w-0">
              <p className="font-semibold text-ink-950">{auditActionLabel(log.action)}</p>
              <p className="mt-1 truncate text-ink-600">{log.shop?.name ?? log.description}</p>
              <p className="mt-1 text-xs text-ink-500">{formatDateTime(log.createdAt)}</p>
            </div>
          </Link>
        ))}
        {logs.length === 0 ? (
          <p className="p-4 text-sm text-ink-500">Hozircha audit yozuvlari yo'q.</p>
        ) : null}
      </div>
    </section>
  );
}

function EmptyDashboard() {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-6 text-center shadow-sm">
      <p className="font-semibold text-ink-950">Hozircha do'konlar mavjud emas.</p>
      <p className="mt-2 text-sm text-ink-500">Birinchi do'konni yarating.</p>
      <Link
        className="mt-4 inline-flex h-10 items-center justify-center rounded-md bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-800"
        to="/service/shops?new=1"
      >
        + Yangi do'kon
      </Link>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-5" aria-busy="true">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div className="h-32 animate-pulse rounded-md bg-ink-100" key={index} />
        ))}
      </section>
      <section className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="h-32 animate-pulse rounded-md bg-ink-100" />
        <div className="h-32 animate-pulse rounded-md bg-ink-100" />
      </section>
      <section className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="h-80 animate-pulse rounded-md bg-ink-100" />
        <div className="h-80 animate-pulse rounded-md bg-ink-100" />
      </section>
    </div>
  );
}

function DashboardError({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="mx-auto max-w-7xl rounded-md border border-petal-100 bg-petal-50 p-6 text-center shadow-sm">
      <p className="font-semibold text-petal-700">Dashboard ma'lumotlarini yuklab bo'lmadi.</p>
      <button
        className="mt-4 h-10 rounded-md border border-petal-200 bg-[#dfe8df] px-4 text-sm font-semibold text-petal-700 hover:bg-petal-50"
        onClick={onRetry}
        type="button"
      >
        Qayta urinish
      </button>
    </section>
  );
}

function auditActionLabel(action: string) {
  const labels: Record<string, string> = {
    SHOP_CREATED: "Do'kon yaratildi",
    SHOP_UPDATED: "Do'kon tahrirlandi",
    SHOP_BLOCKED: "Do'kon bloklandi",
    SHOP_UNBLOCKED: "Do'kon faollashtirildi",
    OWNER_PASSWORD_RESET: 'Owner paroli reset qilindi',
    SHOP_ARCHIVED: "Do'kon arxivlandi",
    SHOP_UNARCHIVED: "Do'kon arxivdan chiqarildi",
    SHOP_SESSIONS_REVOKED: 'Sessiyalar bekor qilindi',
  };

  return labels[action] ?? action;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('uz-UZ');
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
