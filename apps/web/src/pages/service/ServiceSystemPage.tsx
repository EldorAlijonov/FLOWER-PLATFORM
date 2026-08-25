import { useQuery } from '@tanstack/react-query';
import { Activity, Database, Radio, Server } from 'lucide-react';
import { apiClient } from '../../lib/api-client';

export function ServiceSystemPage() {
  const healthQuery = useQuery({
    queryKey: ['platform-system-health'],
    queryFn: () => apiClient.platformSystem.health(),
    refetchInterval: 60000,
    retry: false,
  });
  const health = healthQuery.data;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <section>
        <h2 className="text-xl font-semibold text-ink-950">Tizim holati</h2>
        <p className="mt-1 text-sm text-ink-500">Platform backend va asosiy servislar holati.</p>
      </section>

      {healthQuery.isLoading ? <SystemSkeleton /> : null}
      {healthQuery.isError ? (
        <ErrorState onRetry={() => void healthQuery.refetch()} />
      ) : null}

      {health ? (
        <>
          <section className="grid gap-4 sm:grid-cols-3">
            <StatusCard icon={Server} label="API" value={health.api === 'UP' ? 'Healthy' : 'Down'} tone={health.api === 'UP' ? 'success' : 'danger'} />
            <StatusCard icon={Database} label="Database" value={health.database === 'UP' ? 'Connected' : 'Down'} tone={health.database === 'UP' ? 'success' : 'danger'} />
            <StatusCard icon={Radio} label="Notifications" value={health.notifications === 'UP' ? 'Running' : 'Down'} tone={health.notifications === 'UP' ? 'success' : 'danger'} />
          </section>

          <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <Activity aria-hidden="true" className="text-ink-500" size={18} />
              <h3 className="font-semibold text-ink-950">Runtime</h3>
            </div>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <Info label="Status" value={health.status} />
              <Info label="API latency" value={`${health.apiLatencyMs} ms`} />
              <Info
                label="Database latency"
                value={health.databaseLatencyMs === null ? '-' : `${health.databaseLatencyMs} ms`}
              />
              <Info label="Uptime" value={formatUptime(health.uptimeSeconds)} />
              <Info label="Version" value={health.version} />
              <Info label="Environment" value={health.environment} />
              <Info label="Last check" value={new Date(health.lastCheck).toLocaleString('uz-UZ')} />
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

function SystemSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <section className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div className="h-32 animate-pulse rounded-md bg-ink-100" key={index} />
        ))}
      </section>
      <div className="h-56 animate-pulse rounded-md bg-ink-100" />
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="rounded-md border border-petal-100 bg-petal-50 p-6 text-center shadow-sm">
      <p className="font-semibold text-petal-700">Tizim holatini tekshirib bo'lmadi.</p>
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

function StatusCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Server;
  label: string;
  value: string;
  tone: 'success' | 'danger';
}) {
  const color = tone === 'success' ? 'text-brand-700 bg-brand-50' : 'text-petal-700 bg-petal-50';

  return (
    <article className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm">
      <div className={`flex h-10 w-10 items-center justify-center rounded-md ${color}`}>
        <Icon aria-hidden="true" size={20} />
      </div>
      <p className="mt-3 text-sm text-ink-500">{label}</p>
      <p className="mt-1 text-xl font-semibold text-ink-950">{value}</p>
    </article>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-ink-200 bg-[#d7e2d9] p-3">
      <p className="text-xs text-ink-500">{label}</p>
      <p className="mt-1 font-semibold text-ink-950">{value}</p>
    </div>
  );
}

function formatUptime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours}h ${minutes}m ${seconds}s`;
}
