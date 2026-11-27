import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import type { Notification } from '../../../../backend/modules/notifications/types.ts';
import { listNotifications, markAllRead } from '../../api/notifications.ts';
import { formatDate } from '../../features/proposals/text.ts';
import { navigate } from '../../router.tsx';
import { cx } from '../ui/classes.ts';

/** How often to check for new notifications. */
const POLL_MS = 30_000;

/** The navbar bell: an unread count, and a list that opens on click. Opening it marks everything read. */
export function NotificationBell({ linkTo }: { linkTo: (proposalId: number) => string }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // A failed check (server restarting, logged out) just waits for the next one.
    const check = () => listNotifications().then((d) => { setNotifications(d.notifications); setUnread(d.unread); }, () => {});
    check();
    const timer = setInterval(check, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener('mousedown', close);
    addEventListener('keydown', close);
    return () => { removeEventListener('mousedown', close); removeEventListener('keydown', close); };
  }, [open]);

  function toggle() {
    setOpen(!open);
    // The list keeps showing which ones were new until the next check; the count clears now.
    if (!open && unread > 0) markAllRead().then(() => setUnread(0), () => {});
  }

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        className="relative rounded-sm p-2 transition-colors hover:bg-brand-dark"
      >
        <Bell size={20} aria-hidden />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] border border-gray-200 bg-white text-gray-800 shadow-lg">
          <p className="border-b border-gray-200 px-4 py-3 text-xs font-bold uppercase tracking-widest text-brand">Notifications</p>
          {notifications.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gray-400">Nothing yet.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => { setOpen(false); navigate(linkTo(n.proposalId)); }}
                    className={cx('w-full border-b border-gray-100 px-4 py-3 text-left text-sm hover:bg-surface', !n.read && 'bg-green-50 font-semibold')}
                  >
                    <p>{n.message}</p>
                    <p className="mt-1 text-xs font-normal text-gray-500">{formatDate(n.createdAt)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
