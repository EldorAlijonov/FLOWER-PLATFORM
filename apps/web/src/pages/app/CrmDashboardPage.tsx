import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  PackageSearch,
  ReceiptText,
  ShoppingBag,
  WalletCards,
} from 'lucide-react';
import { apiClient } from '../../lib/api-client';

const metricMeta = [
  { key: 'todaySales', label: 'Bugungi savdo', icon: ShoppingBag, suffix: " so'm" },
  { key: 'todayOrders', label: 'Bugungi buyurtmalar', icon: ClipboardList },
  { key: 'preparingOrders', label: 'Tayyorlanayotgan buyurtmalar', icon: CalendarClock },
  { key: 'readyOrders', label: 'Tayyor buyurtmalar', icon: CheckCircle2 },
  { key: 'totalDebt', label: 'Umumiy qarzdorlik', icon: WalletCards, suffix: " so'm" },
  { key: 'todayExpenses', label: 'Bugungi xarajat', icon: ReceiptText, suffix: " so'm" },
  { key: 'lowStockProducts', label: 'Kam qolgan mahsulotlar', icon: PackageSearch },
] as const;

const blocks = [
  { key: 'todayOrders', title: 'Bugungi buyurtmalar', empty: 'Bugun uchun buyurtma mavjud emas.' },
  {
    key: 'upcomingOrders',
    title: 'Yaqinlashayotgan buyurtmalar',
    empty: 'Yaqin muddatli buyurtmalar hali yoq.',
  },
  { key: 'indebtedCustomers', title: 'Qarzdor mijozlar', empty: 'Qarzdor mijozlar yoq.' },
  {
    key: 'lowStockProducts',
    title: 'Kam qolgan mahsulotlar',
    empty: 'Kam qolgan mahsulotlar aniqlanmadi.',
  },
  { key: 'recentSales', title: "So'nggi savdolar", empty: 'Savdolar hali mavjud emas.' },
  {
    key: 'importantNotifications',
    title: 'Muhim bildirishnomalar',
    empty: 'Muhim bildirishnomalar yoq.',
  },
] as const;

export function CrmDashboardPage() {
  const dashboardQuery = useQuery({
    queryKey: ['crm-dashboard'],
    queryFn: () => apiClient.crmAdmin.getDashboard(),
  });

  if (dashboardQuery.isLoading) {
    return <DashboardSkeleton />;
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <section className="rounded-md border border-petal-100 bg-petal-50 p-4 text-sm text-petal-700">
        Dashboard ma'lumotlarini yuklab bo'lmadi.
      </section>
    );
  }

  const { metrics } = dashboardQuery.data;

  return (
    <div className="space-y-6">
      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
          Operation center
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-ink-950">Bosh sahifa</h1>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metricMeta.map((metric) => {
          const Icon = metric.icon;
          const value = metrics[metric.key];

          return (
            <article
              className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm"
              key={metric.key}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-ink-600">{metric.label}</p>
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                  <Icon aria-hidden="true" size={18} />
                </span>
              </div>
              <p className="mt-4 text-2xl font-semibold text-ink-950">
                {formatMetric(value)}
                {'suffix' in metric ? metric.suffix : ''}
              </p>
            </article>
          );
        })}
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        {blocks.map((block) => (
          <DashboardBlock
            empty={block.empty}
            key={block.key}
            title={block.title}
            total={dashboardQuery.data.blocks[block.key].length}
          />
        ))}
      </section>
    </div>
  );
}

function DashboardBlock({ title, empty, total }: { title: string; empty: string; total: number }) {
  return (
    <article className="min-h-[190px] rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
      <div className="flex items-center justify-between border-b border-ink-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-ink-950">{title}</h2>
        <span className="rounded-md bg-[#cbd9ce] px-2 py-1 text-xs font-semibold text-ink-700">
          {total}
        </span>
      </div>
      <div className="flex min-h-[130px] items-center justify-center px-4 py-6">
        <div className="text-center">
          <AlertTriangle aria-hidden="true" className="mx-auto text-ink-500" size={22} />
          <p className="mt-2 text-sm font-medium text-ink-700">{empty}</p>
          <p className="mt-1 text-xs text-ink-500">Modul ulanganda real ma'lumotlar chiqadi.</p>
        </div>
      </div>
    </article>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 7 }).map((_, index) => (
        <div
          className="h-32 animate-pulse rounded-md border border-ink-200 bg-[#dfe8df]"
          key={index}
        />
      ))}
    </div>
  );
}

function formatMetric(value: number) {
  return new Intl.NumberFormat('uz-UZ').format(value);
}
