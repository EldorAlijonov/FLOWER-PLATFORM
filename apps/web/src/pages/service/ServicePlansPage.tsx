import { useQuery } from '@tanstack/react-query';
import { CreditCard } from 'lucide-react';
import { apiClient } from '../../lib/api-client';

export function ServicePlansPage() {
  const plansQuery = useQuery({
    queryKey: ['platform-plans'],
    queryFn: () => apiClient.platformPlans.list(),
    retry: false,
  });

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <section>
        <h2 className="text-xl font-semibold text-ink-950">Tariflar / obuna</h2>
        <p className="mt-1 text-sm text-ink-500">
          Payment ulanmagan MVP: tariflar va obuna holatlari Service Panel orqali nazorat qilinadi.
        </p>
      </section>

      {plansQuery.isLoading ? <PlansSkeleton /> : null}
      {plansQuery.isError ? (
        <ErrorState onRetry={() => void plansQuery.refetch()} />
      ) : null}

      {plansQuery.data && plansQuery.data.plans.length === 0 ? <EmptyState /> : null}

      {plansQuery.data && plansQuery.data.plans.length > 0 ? (
        <>
          <section className="grid gap-4 md:grid-cols-3">
            {plansQuery.data.plans.map((plan) => (
              <article
                className="rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-sm"
                key={plan.code}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-brand-700">{plan.name}</p>
                    <h3 className="mt-2 text-lg font-semibold text-ink-950">
                      {plan.description}
                    </h3>
                  </div>
                  <span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-800">
                    {plan.shopsCount} shop
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <p className="text-ink-500">Filial limit</p>
                  <p className="text-right font-semibold text-ink-700">{plan.maxBranches}</p>
                  <p className="text-ink-500">User limit</p>
                  <p className="text-right font-semibold text-ink-700">{plan.maxUsers}</p>
                </div>
                <ul className="mt-5 space-y-2 text-sm text-ink-600">
                  {plan.features.map((feature, index) => (
                    <li className="rounded-md bg-ink-50 px-3 py-2" key={feature}>
                      <span className="mr-2 font-semibold text-brand-700">{index + 1}.</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </section>

          <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-sm">
            <h3 className="font-semibold text-ink-950">Obuna holatlari</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {Object.entries(plansQuery.data.subscriptionStatuses).map(([status, count]) => (
                <div className="rounded-md border border-ink-200 bg-[#d7e2d9] p-4" key={status}>
                  <p className="text-sm text-ink-500">{status}</p>
                  <p className="mt-2 text-2xl font-semibold text-ink-950">{count}</p>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function PlansSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <section className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div className="h-72 animate-pulse rounded-md bg-ink-100" key={index} />
        ))}
      </section>
      <div className="h-32 animate-pulse rounded-md bg-ink-100" />
    </div>
  );
}

function EmptyState() {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-6 text-center shadow-sm">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#cbd9ce] text-ink-500">
        <CreditCard aria-hidden="true" size={22} />
      </span>
      <p className="mt-3 font-semibold text-ink-950">Tariflar topilmadi.</p>
      <p className="mt-1 text-sm text-ink-500">
        Plan konfiguratsiyasi backenddan qaytganda shu yerda ko'rinadi.
      </p>
    </section>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="rounded-md border border-petal-100 bg-petal-50 p-6 text-center shadow-sm">
      <p className="font-semibold text-petal-700">Tariflarni yuklab bo'lmadi.</p>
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
