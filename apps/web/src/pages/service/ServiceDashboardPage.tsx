import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  BellRing,
  CalendarClock,
  CalendarPlus,
  Clock3,
  CreditCard,
  Store,
  StoreIcon,
  TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ServicePagination } from '../../components/service/ServicePagination';
import { ServiceStatCard } from '../../components/service/ServiceStatCard';
import { ShopStatusBadge } from '../../components/service/ShopStatusBadge';
import { apiClient } from '../../lib/api-client';

const RECENT_SHOPS_PAGE_SIZE = 5;

export function ServiceDashboardPage() {
  const [recentPage, setRecentPage] = useState(1);
  const dashboardQuery = useQuery({
    queryKey: ['platform-dashboard'],
    queryFn: () => apiClient.platformDashboard.get(),
    retry: false,
  });

  if (dashboardQuery.isLoading) {
    return <p className="text-sm text-ink-500">Yuklanmoqda...</p>;
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <p className="rounded-md border border-petal-100 bg-petal-50 p-3 text-sm text-petal-700">
        Dashboardni yuklab bo'lmadi.
      </p>
    );
  }

  const stats = [
    {
      title: "Jami do'konlar",
      value: String(dashboardQuery.data.totalShops),
      subtitle: "Platformadagi barcha do'konlar",
      icon: Store,
      to: '/service/shops',
    },
    {
      title: "Faol do'konlar",
      value: String(dashboardQuery.data.activeShops),
      subtitle: "Hozir faol ishlayotgan do'konlar",
      icon: StoreIcon,
      to: '/service/shops?status=ACTIVE',
    },
    {
      title: "Bloklangan do'konlar",
      value: String(dashboardQuery.data.blockedShops),
      subtitle: "Kirish cheklangan do'konlar",
      icon: TriangleAlert,
      to: '/service/shops?status=BLOCKED',
    },
    {
      title: 'Arxivlangan',
      value: String(dashboardQuery.data.archivedShops),
      subtitle: "Ro'yxatdan chiqarilgan do'konlar",
      icon: Archive,
      to: '/service/shops?status=ARCHIVED',
    },
    {
      title: '30 kun ichida',
      value: String(dashboardQuery.data.createdLast30Days),
      subtitle: "Oxirgi 30 kunda yaratilgan do'konlar",
      icon: CalendarPlus,
      to: '/service/shops?sort=created_desc',
    },
    {
      title: 'Obunasi tugayotganlar',
      value: String(dashboardQuery.data.expiringSubscriptions),
      subtitle: '7 kun ichida tugaydigan obunalar',
      icon: CalendarClock,
      to: '/service/plans',
    },
    {
      title: 'Obunasi tugaganlar',
      value: String(dashboardQuery.data.expiredSubscriptions),
      subtitle: 'Expired holatdagi obunalar',
      icon: TriangleAlert,
      to: '/service/plans',
    },
    {
      title: 'Muhim unread',
      value: String(dashboardQuery.data.unreadImportantNotifications),
      subtitle: "O'qilmagan muhim bildirishnomalar",
      icon: BellRing,
      to: '/service/notifications?status=important',
    },
    {
      title: 'START / BUSINESS / PRO',
      value: `${dashboardQuery.data.plans.START}/${dashboardQuery.data.plans.BUSINESS}/${dashboardQuery.data.plans.PRO}`,
      subtitle: "Tariflar bo'yicha taqsimot",
      icon: CreditCard,
      to: '/service/plans',
    },
  ];
  const recentShops = dashboardQuery.data.recentShops;
  const recentTotalPages = Math.max(1, Math.ceil(recentShops.length / RECENT_SHOPS_PAGE_SIZE));
  const currentRecentPage = Math.min(recentPage, recentTotalPages);
  const paginatedRecentShops = recentShops.slice(
    (currentRecentPage - 1) * RECENT_SHOPS_PAGE_SIZE,
    currentRecentPage * RECENT_SHOPS_PAGE_SIZE,
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((stat) => (
          <ServiceStatCard key={stat.title} {...stat} />
        ))}
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
          <div className="border-b border-ink-200 px-4 py-4 sm:px-5">
            <h2 className="text-base font-semibold text-ink-950">Obunasi tugayotgan do'konlar</h2>
          </div>
          <div className="divide-y divide-ink-100">
            {dashboardQuery.data.expiringSubscriptionShops.map((shop) => (
              <Link
                className="grid gap-2 px-4 py-4 text-sm transition hover:bg-[#f2f7f1] sm:grid-cols-[1fr_8rem] sm:items-center sm:px-5"
                key={shop.id}
                to={`/service/shops/${shop.id}`}
              >
                <div>
                  <p className="font-semibold text-ink-950">{shop.name}</p>
                  <p className="mt-1 text-xs text-ink-500">{shop.ownerName}</p>
                </div>
                <p className="font-medium text-ink-700">
                  {shop.subscriptionEndAt ? new Date(shop.subscriptionEndAt).toLocaleDateString('uz-UZ') : '-'}
                </p>
              </Link>
            ))}
            {dashboardQuery.data.expiringSubscriptionShops.length === 0 ? (
              <p className="p-4 text-sm text-ink-500">7 kun ichida tugaydigan obuna yo'q.</p>
            ) : null}
          </div>
        </section>

        <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
          <div className="border-b border-ink-200 px-4 py-4 sm:px-5">
            <h2 className="text-base font-semibold text-ink-950">Muhim bildirishnomalar</h2>
          </div>
          <div className="divide-y divide-ink-100">
            {dashboardQuery.data.importantNotifications.map((notification) => (
              <Link
                className="block px-4 py-4 text-sm transition hover:bg-[#f2f7f1] sm:px-5"
                key={notification.id}
                to={notification.actionUrl ?? '/service/notifications'}
              >
                <p className="font-semibold text-ink-950">{notification.title}</p>
                <p className="mt-1 text-ink-600">{notification.message}</p>
              </Link>
            ))}
            {dashboardQuery.data.importantNotifications.length === 0 ? (
              <p className="p-4 text-sm text-ink-500">Muhim bildirishnoma yo'q.</p>
            ) : null}
          </div>
        </section>
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
        <div className="border-b border-ink-200 px-4 py-4 sm:px-5">
          <h2 className="text-base font-semibold text-ink-950">Oxirgi yaratilgan do'konlar</h2>
          <p className="mt-1 text-sm text-ink-500">Real database ma'lumotlari.</p>
        </div>
        <div className="divide-y divide-ink-100">
          {paginatedRecentShops.map((shop, index) => (
            <Link
              className="grid gap-3 px-4 py-4 text-sm transition hover:bg-[#f2f7f1] focus:outline-none focus:ring-4 focus:ring-brand-100 sm:grid-cols-[3rem_1.4fr_0.8fr_0.8fr_0.7fr] sm:items-center sm:px-5"
              key={shop.id}
              to={`/service/shops/${shop.id}`}
            >
              <span className="font-medium text-ink-500">
                {(currentRecentPage - 1) * RECENT_SHOPS_PAGE_SIZE + index + 1}
              </span>
              <div>
                <p className="font-semibold text-ink-950">{shop.name}</p>
                <p className="mt-1 text-xs text-ink-500">{shop.ownerName}</p>
              </div>
              <ShopStatusBadge status={shop.status} />
              <p className="text-ink-600">{new Date(shop.createdAt).toLocaleDateString('uz-UZ')}</p>
              <p className="font-medium text-ink-700">{shop.plan}</p>
            </Link>
          ))}
          {dashboardQuery.data.recentShops.length === 0 ? (
            <p className="p-4 text-sm text-ink-500">Hozircha do'konlar mavjud emas.</p>
          ) : null}
        </div>
        <ServicePagination
          onPageChange={setRecentPage}
          page={currentRecentPage}
          pageSize={RECENT_SHOPS_PAGE_SIZE}
          totalItems={recentShops.length}
        />
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
        <div className="border-b border-ink-200 px-4 py-4 sm:px-5">
          <div className="flex items-center gap-2">
            <Clock3 aria-hidden="true" className="text-ink-500" size={18} />
            <h2 className="text-base font-semibold text-ink-950">So'nggi amallar</h2>
          </div>
        </div>
        <div className="divide-y divide-ink-100">
          {dashboardQuery.data.recentAudit.map((log) => (
            <Link
              className="grid gap-3 px-4 py-4 text-sm transition hover:bg-[#f2f7f1] focus:outline-none focus:ring-4 focus:ring-brand-100 md:grid-cols-[12rem_minmax(0,1fr)_10rem] md:items-center"
              key={log.id}
              to={log.shop ? `/service/audit?shopId=${log.shop.id}` : `/service/audit?action=${log.action}`}
            >
              <p className="whitespace-nowrap text-ink-500">
                {new Date(log.createdAt).toLocaleString('uz-UZ')}
              </p>
              <div className="min-w-0">
                <p className="font-semibold text-ink-950">{log.description}</p>
                <p className="mt-1 text-xs text-ink-500">{log.shop?.name ?? '-'}</p>
              </div>
              <span className="w-fit rounded-md bg-ink-100 px-2 py-1 text-xs font-semibold text-ink-700 md:justify-self-end">
                {log.action}
              </span>
            </Link>
          ))}
          {dashboardQuery.data.recentAudit.length === 0 ? (
            <p className="p-4 text-sm text-ink-500">Hozircha audit yozuvlari yo'q.</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
