import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useToast } from '../../components/notifications/ToastProvider';
import { ServiceConfirmModal } from '../../components/service/ServiceConfirmModal';
import { apiClient } from '../../lib/api-client';

type ConfirmAction = { type: 'session'; id: string } | { type: 'others' } | null;

export function ServiceSecurityPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const securityQuery = useQuery({
    queryKey: ['platform-security-center'],
    queryFn: () => apiClient.platformSecurity.get(),
    retry: false,
  });
  const revokeSessionMutation = useMutation({
    mutationFn: (id: string) => apiClient.platformSecurity.revokeSession(id),
    onSuccess: async (data) => {
      toast.success({ title: `${data.revoked} ta sessiya bekor qilindi.` });
      setConfirmAction(null);
      await queryClient.invalidateQueries({ queryKey: ['platform-security-center'] });
      await queryClient.invalidateQueries({ queryKey: ['platform-security'] });
    },
    onError: () => toast.error({ title: "Sessiyani bekor qilib bo'lmadi." }),
  });
  const revokeOthersMutation = useMutation({
    mutationFn: () => apiClient.platformSecurity.revokeOtherSessions(),
    onSuccess: async (data) => {
      toast.success({ title: `${data.revoked} ta boshqa sessiya bekor qilindi.` });
      setConfirmAction(null);
      await queryClient.invalidateQueries({ queryKey: ['platform-security-center'] });
      await queryClient.invalidateQueries({ queryKey: ['platform-security'] });
    },
    onError: () => toast.error({ title: "Boshqa sessiyalarni bekor qilib bo'lmadi." }),
  });

  function confirmCurrentAction() {
    if (confirmAction?.type === 'session') revokeSessionMutation.mutate(confirmAction.id);
    if (confirmAction?.type === 'others') revokeOthersMutation.mutate();
  }

  const pending = revokeSessionMutation.isPending || revokeOthersMutation.isPending;
  const data = securityQuery.data;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-ink-950">Xavfsizlik</h2>
          <p className="mt-1 text-sm text-ink-500">Platform sessiyalari va xavfsizlik signallari.</p>
        </div>
        <button
          className="inline-flex h-10 w-fit items-center justify-center gap-2 rounded-md border border-petal-200 bg-[#dfe8df] px-4 text-sm font-semibold text-petal-700 hover:bg-petal-50 disabled:opacity-50"
          disabled={!data || data.sessions.filter((session) => session.status === 'ACTIVE' && !session.current).length === 0}
          onClick={() => setConfirmAction({ type: 'others' })}
          type="button"
        >
          <XCircle aria-hidden="true" size={16} />
          Boshqa sessiyalarni yopish
        </button>
      </section>

      {securityQuery.isLoading ? <p className="text-sm text-ink-500">Yuklanmoqda...</p> : null}
      {securityQuery.isError ? (
        <ErrorState onRetry={() => void securityQuery.refetch()} />
      ) : null}

      {data ? (
        <>
          <section className="grid gap-4 sm:grid-cols-3">
            <Summary label="Faol sessiyalar" value={String(data.sessions.filter((session) => session.status === 'ACTIVE').length)} />
            <Summary label="Failed loginlar" value={String(data.failedLogins.length)} />
            <Summary label="Bloklangan do'konlar" value={String(data.blockedShops)} />
          </section>

          <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
            <div className="border-b border-ink-200 px-4 py-4">
              <h3 className="font-semibold text-ink-950">Platform sessiyalar</h3>
            </div>
            <div className="divide-y divide-ink-100">
              {data.sessions.map((session) => (
                <div className="grid gap-3 px-4 py-4 text-sm lg:grid-cols-[1fr_8rem_10rem_10rem_8rem]" key={session.id}>
                  <div>
                    <p className="font-semibold text-ink-950">
                      {session.deviceName} {session.current ? '(joriy)' : ''}
                    </p>
                    <p className="mt-1 text-xs text-ink-500">{session.userAgent ?? 'Unknown user-agent'}</p>
                    <p className="mt-1 text-xs text-ink-500">IP: {session.ipAddress ?? '-'}</p>
                  </div>
                  <p className="text-ink-600">{session.status}</p>
                  <p className="text-ink-600">{new Date(session.createdAt).toLocaleString('uz-UZ')}</p>
                  <p className="text-ink-600">
                    {session.lastSeenAt ? new Date(session.lastSeenAt).toLocaleString('uz-UZ') : '-'}
                  </p>
                  <button
                    className="h-9 rounded-md border border-petal-200 px-3 text-sm font-semibold text-petal-700 hover:bg-petal-50 disabled:opacity-50"
                    disabled={session.current || session.status !== 'ACTIVE'}
                    onClick={() => setConfirmAction({ type: 'session', id: session.id })}
                    type="button"
                  >
                    Bekor qilish
                  </button>
                </div>
              ))}
              {data.sessions.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-ink-500">Platform sessiya topilmadi.</p>
              ) : null}
            </div>
          </section>

          <section className="grid gap-5 lg:grid-cols-2">
            <Panel title="Failed login urinishlari">
              {data.failedLogins.map((log) => (
                <div className="border-b border-ink-100 py-3 text-sm last:border-0" key={log.id}>
                  <p className="font-semibold text-ink-950">{log.login}</p>
                  <p className="mt-1 text-ink-500">
                    {new Date(log.createdAt).toLocaleString('uz-UZ')} · {log.ipAddress ?? '-'} · {log.reason ?? log.action}
                  </p>
                </div>
              ))}
              {data.failedLogins.length === 0 ? (
                <p className="py-3 text-sm text-ink-500">Failed login urinishlari yo'q.</p>
              ) : null}
            </Panel>
            <Panel title="Security notificationlar">
              {data.securityNotifications.map((notification) => (
                <div className="border-b border-ink-100 py-3 text-sm last:border-0" key={notification.id}>
                  <p className="font-semibold text-ink-950">{notification.title}</p>
                  <p className="mt-1 text-ink-600">{notification.message}</p>
                </div>
              ))}
              {data.securityNotifications.length === 0 ? (
                <p className="py-3 text-sm text-ink-500">Security notificationlar yo'q.</p>
              ) : null}
            </Panel>
          </section>
        </>
      ) : null}

      <ServiceConfirmModal
        confirmLabel="Bekor qilish"
        message={
          confirmAction?.type === 'others'
            ? 'Joriy sessiyadan tashqari barcha platform sessiyalari bekor qilinadi.'
            : 'Tanlangan platform sessiyasi bekor qilinadi.'
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={confirmCurrentAction}
        open={Boolean(confirmAction)}
        pending={pending}
        title="Sessiyani bekor qilish"
        tone="danger"
      />
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm">
      <p className="text-sm text-ink-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-ink-950">{value}</p>
    </article>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="rounded-md border border-petal-100 bg-petal-50 p-6 text-center shadow-sm">
      <p className="font-semibold text-petal-700">Xavfsizlik ma'lumotlarini yuklab bo'lmadi.</p>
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

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <ShieldAlert aria-hidden="true" className="text-ink-500" size={18} />
        <h3 className="font-semibold text-ink-950">{title}</h3>
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}
