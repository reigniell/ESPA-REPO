import type { ReactNode } from 'react';
import { Link } from '../../router.tsx';
import { Navbar } from './Navbar.tsx';

/** The top bar for a logged-out visitor on a public content page: the ESPA wordmark and a way to log in. */
function PublicBar() {
  return (
    <nav className="sticky top-0 z-50 flex items-center justify-between gap-4 bg-brand px-4 py-3 text-white sm:p-4">
      <Link to="/" aria-label="ESPA home" className="rounded-sm text-2xl font-black tracking-tighter focus:outline-none focus-visible:ring-2 focus-visible:ring-white">ESPA</Link>
      <Link to="/login" className="rounded-sm px-2 py-1 text-xs font-bold uppercase tracking-widest hover:bg-brand-dark">Log in</Link>
    </nav>
  );
}

/**
 * Layout for content pages: top bar, a centred content column and a footer kept at the bottom.
 * Logged-in pages pass `navbar`; without it (a logged-out visitor) the bar only offers a way to log in.
 */
export function AppShell({ navbar, children }: { navbar?: Parameters<typeof Navbar>[0]; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      {navbar ? <Navbar {...navbar} /> : <PublicBar />}
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-8">{children}</main>
      <footer className="border-t border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 text-xs text-gray-500 sm:flex-row sm:justify-between sm:px-8">
          <p><span className="font-bold text-brand">ESPA</span> · Expert System for Proposal Assessment</p>
          <p>College of Computer Studies · LSPU Sta. Cruz · {new Date().getFullYear()}</p>
        </div>
      </footer>
    </div>
  );
}
