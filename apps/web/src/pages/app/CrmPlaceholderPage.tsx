import type { LucideIcon } from 'lucide-react';
import { Construction } from 'lucide-react';

type CrmPlaceholderPageProps = {
  title: string;
  description: string;
  icon?: LucideIcon;
};

export function CrmPlaceholderPage({
  title,
  description,
  icon: Icon = Construction,
}: CrmPlaceholderPageProps) {
  return (
    <section className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
          CRM foundation
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-ink-950">{title}</h1>
      </div>
      <div className="rounded-md border border-dashed border-ink-200 bg-[#dfe8df] p-6">
        <Icon aria-hidden="true" className="text-brand-700" size={24} />
        <p className="mt-4 max-w-2xl text-sm text-ink-600">{description}</p>
      </div>
    </section>
  );
}
