import type { Notification } from '../../../backend/modules/notifications/types.ts';
import { api } from './client.ts';

type Notifications = { notifications: Notification[]; unread: number };

/** The logged-in user's latest notifications and their unread count. */
export async function listNotifications(): Promise<Notifications> {
  return api('GET', '/notifications');
}

/** Marks all of the logged-in user's notifications as read. */
export async function markAllRead(): Promise<Notifications> {
  return api('POST', '/notifications/read');
}
