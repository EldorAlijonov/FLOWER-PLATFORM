import { getNotificationsEventUrl, type PlatformNotification } from '@flower-platform/api-client';
import type React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { apiBaseUrl } from '../../lib/api-client';
import { refreshNotifications } from './NotificationBell';
import { useToast } from './ToastProvider';

export function NotificationRealtimeProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const toast = useToast();

  useEffect(() => {
    const eventSource = new EventSource(getNotificationsEventUrl(apiBaseUrl), {
      withCredentials: true,
    });

    eventSource.addEventListener('notification', (event) => {
      const notification = parseNotification((event as MessageEvent).data);

      if (!notification) {
        return;
      }

      refreshNotifications(queryClient);
      toastByType(toast, notification);
    });

    return () => eventSource.close();
  }, [queryClient, toast]);

  return <>{children}</>;
}

function parseNotification(data: string): PlatformNotification | null {
  try {
    const value = JSON.parse(data) as Partial<PlatformNotification>;

    if (
      typeof value.id === 'string' &&
      typeof value.title === 'string' &&
      typeof value.message === 'string' &&
      (value.type === 'INFO' ||
        value.type === 'SUCCESS' ||
        value.type === 'WARNING' ||
        value.type === 'ERROR')
    ) {
      return value as PlatformNotification;
    }
  } catch {
    return null;
  }

  return null;
}

function toastByType(
  toast: ReturnType<typeof useToast>,
  notification: PlatformNotification,
) {
  const input = {
    title: notification.title,
    message: notification.message,
    actionLabel: notification.actionLabel ?? undefined,
    actionUrl: notification.actionUrl ?? undefined,
  };

  if (notification.type === 'SUCCESS') toast.success(input);
  else if (notification.type === 'WARNING') toast.warning(input);
  else if (notification.type === 'ERROR') toast.error(input);
  else toast.info(input);
}
