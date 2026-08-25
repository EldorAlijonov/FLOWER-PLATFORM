import type { NotificationCategory, NotificationType } from '@flower-platform/api-client';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  Store,
  UserRound,
  WalletCards,
  Wrench,
  XCircle,
} from 'lucide-react';

export function notificationTypeMeta(type: NotificationType) {
  if (type === 'SUCCESS') {
    return {
      label: 'Success',
      Icon: CheckCircle2,
      accent: 'border-l-brand-600',
      icon: 'bg-brand-50 text-brand-700',
      surface: 'bg-brand-50/60',
      text: 'text-brand-800',
    };
  }

  if (type === 'WARNING') {
    return {
      label: 'Warning',
      Icon: AlertTriangle,
      accent: 'border-l-sun-600',
      icon: 'bg-sun-50 text-sun-700',
      surface: 'bg-sun-50/70',
      text: 'text-sun-700',
    };
  }

  if (type === 'ERROR') {
    return {
      label: 'Error',
      Icon: XCircle,
      accent: 'border-l-petal-600',
      icon: 'bg-petal-50 text-petal-700',
      surface: 'bg-petal-50/70',
      text: 'text-petal-700',
    };
  }

  if (type === 'SECURITY') {
    return {
      label: 'Security',
      Icon: ShieldAlert,
      accent: 'border-l-petal-700',
      icon: 'bg-petal-50 text-petal-800',
      surface: 'bg-petal-50/70',
      text: 'text-petal-800',
    };
  }

  return {
    label: 'Info',
    Icon: Info,
    accent: 'border-l-sky-500',
    icon: 'bg-sky-50 text-sky-700',
    surface: 'bg-sky-50/70',
    text: 'text-sky-700',
  };
}

export function notificationCategoryMeta(category: NotificationCategory) {
  if (category === 'SHOP') return { label: "Do'kon", Icon: Store };
  if (category === 'SUBSCRIPTION') return { label: 'Obuna', Icon: WalletCards };
  if (category === 'SECURITY') return { label: 'Xavfsizlik', Icon: ShieldAlert };
  if (category === 'SYSTEM') return { label: 'Tizim', Icon: Wrench };
  if (category === 'USER') return { label: 'User', Icon: UserRound };
  return { label: "To'lov", Icon: WalletCards };
}

export function relativeTime(value: string) {
  const then = new Date(value).getTime();
  const diff = Math.max(0, Date.now() - then);
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return 'Hozirgina';
  if (diff < hour) return `${Math.floor(diff / minute)} daqiqa oldin`;
  if (diff < day) return `${Math.floor(diff / hour)} soat oldin`;
  if (diff < day * 2) return 'Kecha';
  return new Date(value).toLocaleDateString('uz-UZ');
}
