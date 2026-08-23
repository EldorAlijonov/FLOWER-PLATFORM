import { Injectable } from '@nestjs/common';
import { Observable } from 'rxjs';

export type NotificationRealtimeEvent = { type: string; data: unknown };

@Injectable()
export class InMemoryNotificationRealtimePublisher {
  private readonly listeners = new Map<string, Set<(notification: unknown) => void>>();

  stream(platformUserId: string) {
    return new Observable<NotificationRealtimeEvent>((subscriber) => {
      const emit = (notification: unknown) => {
        subscriber.next({ type: 'notification', data: notification });
      };
      const listeners = this.listeners.get(platformUserId) ?? new Set();
      listeners.add(emit);
      this.listeners.set(platformUserId, listeners);
      subscriber.next({ type: 'connected', data: { ok: true } });

      return () => {
        listeners.delete(emit);
        if (listeners.size === 0) {
          this.listeners.delete(platformUserId);
        }
      };
    });
  }

  publish(platformUserId: string, notification: unknown) {
    const listeners = this.listeners.get(platformUserId);

    if (!listeners) {
      return;
    }

    for (const listener of listeners) {
      listener(notification);
    }
  }

  health() {
    return {
      status: 'UP' as const,
      transport: 'in-memory-sse' as const,
      listeners: Array.from(this.listeners.values()).reduce((total, listeners) => total + listeners.size, 0),
    };
  }
}
