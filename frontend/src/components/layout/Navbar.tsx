import { CircleHelp, LogOut } from 'lucide-react';
import { Link } from '../../router.tsx';
import { NotificationBell } from './NotificationBell.tsx';

/** The sticky green top bar: ESPA wordmark (a link home), section name, user (a link to their profile), How it works, notifications and logout. */
export function Navbar({ section, userName, userDetail, notificationLink, onLogout }: {
  section: string;
  userName: string;
  /** e.g. "Student | BSCS" */
  userDetail: string;
  /** Where a notification about a proposal leads; without it there is no bell. */
  notificationLink?: (proposalId: number) => string;
  onLogout: () => void;
}) {
  return (
    <nav className="sticky top-0 z-50 flex items-center justify-between gap-4 bg-brand px-4 py-3 text-white sm:p-4">
      <div className="flex items-center gap-4">
        {/* "/" sends a logged-in user to their own portal's home. */}
        <Link to="/" aria-label="ESPA home" className="rounded-sm text-2xl font-black tracking-tighter focus:outline-none focus-visible:ring-2 focus-visible:ring-white">ESPA</Link>
        <span className="mx-2 hidden h-6 w-px bg-green-800 sm:block" aria-hidden />
        <span className="hidden text-xs sm:inline font-bold uppercase tracking-widest">{section}</span>
      </div>
      <div className="flex min-w-0 items-center gap-3 sm:gap-6">
        <Link to="/profile" title="Edit profile" className="min-w-0 rounded-sm p-1 text-right transition-colors hover:bg-brand-dark">
          <span className="sr-only">Edit profile: </span>
          <p className="truncate text-sm font-bold uppercase">{userName}</p>
          <p className="text-[10px] uppercase text-green-300">{userDetail}</p>
        </Link>
        <Link to="/how-it-works" aria-label="How it works" className="flex items-center gap-2 rounded-sm p-2 transition-colors hover:bg-brand-dark">
          <CircleHelp size={20} aria-hidden />
          <span className="hidden text-xs font-bold uppercase tracking-widest lg:inline" aria-hidden>How it works</span>
        </Link>
        {notificationLink && <NotificationBell linkTo={notificationLink} />}
        <button type="button" onClick={onLogout} aria-label="Log out" className="rounded-sm p-2 transition-colors hover:bg-brand-dark">
          <LogOut size={20} aria-hidden />
        </button>
      </div>
    </nav>
  );
}
