import type { NotificationCategory } from '@flower-platform/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BellRing, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { refreshNotifications } from '../../components/notifications/NotificationBell';
import { apiClient } from '../../lib/api-client';

const preferenceText: Record<NotificationCategory, { title: string; description: string }> = {
  SHOP: {
    title: "Do'kon hodisalari",
    description: "Yangi do'kon, yangilash, bloklash va arxivlash xabarlari.",
  },
  SUBSCRIPTION: {
    title: 'Obuna xabarlari',
    description: 'Obuna holati, tugash muddati va expiry ogohlantirishlari.',
  },
  SECURITY: {
    title: 'Xavfsizlik ogohlantirishlari',
    description: "Login muvaffaqiyatsizligi va parol o'zgarishi kabi muhim xabarlar.",
  },
  SYSTEM: {
    title: 'Tizim xabarlari',
    description: 'Tizim xatolari va muhim servis holatlari.',
  },
  USER: {
    title: 'User xabarlari',
    description: 'Platform va shop user account hodisalari.',
  },
  PAYMENT: {
    title: "To'lov xabarlari",
    description: "Kelajakdagi payment va billing hodisalari uchun tayyor sozlama.",
  },
};

export function ServiceNotificationSettingsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const preferencesQuery = useQuery({
    queryKey: ['notifications-preferences'],
    queryFn: () => apiClient.notifications.preferences(),
  });
  const updateMutation = useMutation({
    mutationFn: ({ category, enabled }: { category: NotificationCategory; enabled: boolean }) =>
      apiClient.notifications.updatePreference(category, enabled),
    onSuccess: () => refreshNotifications(queryClient),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-ink-950">Notification sozlamalari</h2>
          <p className="mt-1 text-sm text-ink-500">
            Service Panel qaysi bildirishnomalarni ko'rsatishini boshqaring.
          </p>
        </div>
        <button
          className="inline-flex h-10 w-fit items-center justify-center gap-2 rounded-md border border-ink-200 bg-[#dfe8df] px-4 text-sm font-semibold text-ink-700 hover:bg-ink-50"
          onClick={() => navigate(-1)}
          type="button"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Qaytish
        </button>
      </section>

      <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
        {preferencesQuery.isLoading ? (
          <p className="p-4 text-sm text-ink-500">Yuklanmoqda...</p>
        ) : null}

        {preferencesQuery.isError ? (
          <p className="m-4 rounded-md border border-petal-100 bg-petal-50 px-3 py-2 text-sm text-petal-700">
            Sozlamalarni yuklab bo'lmadi.
          </p>
        ) : null}

        <div className="divide-y divide-ink-200">
          {preferencesQuery.data?.items.map((preference) => {
            const copy = preferenceText[preference.category];

            return (
              <div
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                key={preference.category}
              >
                <div className="flex gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                    {preference.locked ? (
                      <Lock aria-hidden="true" size={18} />
                    ) : (
                      <BellRing aria-hidden="true" size={18} />
                    )}
                  </span>
                  <div>
                    <p className="font-semibold text-ink-950">{copy.title}</p>
                    <p className="mt-1 text-sm text-ink-500">{copy.description}</p>
                    {preference.locked ? (
                      <p className="mt-1 text-xs font-medium text-sun-700">
                        Critical xabarlar o'chirilmaydi.
                      </p>
                    ) : null}
                  </div>
                </div>

                <button
                  aria-pressed={preference.enabled}
                  className={`flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition ${
                    preference.enabled ? 'bg-brand-700' : 'bg-ink-300'
                  } ${preference.locked ? 'cursor-not-allowed opacity-70' : ''}`}
                  disabled={preference.locked || updateMutation.isPending}
                  onClick={() =>
                    updateMutation.mutate({
                      category: preference.category,
                      enabled: !preference.enabled,
                    })
                  }
                  type="button"
                >
                  <span
                    className={`h-6 w-6 rounded-full bg-white transition ${
                      preference.enabled ? 'translate-x-6' : ''
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
