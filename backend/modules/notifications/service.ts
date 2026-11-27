import type { Database } from '../../db.ts';
import type { User } from '../auth/types.ts';
import type { Notification } from './types.ts';

/** How many notifications a user sees; older ones stay in the table but aren't listed. */
const LIST_LIMIT = 30;

type NotificationRow = { id: number; proposal_id: number; message: string; is_read: number; created_at: string };

/** Tells a user something about a proposal. */
export function notify(db: Database, userId: number, proposalId: number, message: string): void {
  db.prepare('INSERT INTO notifications (user_id, proposal_id, message) VALUES (?, ?, ?)').run(userId, proposalId, message);
}

/** The user's latest notifications, newest first, and how many of all theirs are unread. */
export function listNotifications(db: Database, user: User): { notifications: Notification[]; unread: number } {
  const rows = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT ?').all(user.id, LIST_LIMIT) as NotificationRow[];
  const { unread } = db.prepare('SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0').get(user.id) as { unread: number };
  return {
    notifications: rows.map((r) => ({ id: r.id, proposalId: r.proposal_id, message: r.message, read: r.is_read === 1, createdAt: r.created_at })),
    unread,
  };
}

/** Marks all of the user's notifications as read. */
export function markAllRead(db: Database, user: User): void {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(user.id);
}
