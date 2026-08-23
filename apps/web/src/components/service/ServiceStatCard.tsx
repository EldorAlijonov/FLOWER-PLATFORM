import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';

type ServiceStatCardProps = {
  title: string;
  value: string;
  subtitle: string;
  icon: LucideIcon;
  to?: string;
};

export function ServiceStatCard({ title, value, subtitle, icon: Icon, to }: ServiceStatCardProps) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink-600">{title}</p>
          <p className="mt-2 text-2xl font-semibold text-ink-950">{value}</p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700">
          <Icon aria-hidden="true" size={20} />
        </div>
      </div>
      <p className="mt-3 text-sm text-ink-500">{subtitle}</p>
    </>
  );

  if (to) {
    return (
      <Link
        className="block rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm transition hover:border-brand-200 hover:bg-[#f2f7f1] hover:shadow-md focus:outline-none focus:ring-4 focus:ring-brand-100"
        to={to}
      >
        {content}
      </Link>
    );
  }

  return (
    <article className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm">
      {content}
    </article>
  );
}
