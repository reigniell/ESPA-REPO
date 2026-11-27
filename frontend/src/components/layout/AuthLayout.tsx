import type { ReactNode } from 'react';

/** Layout for the public pages (landing, login, register): the dark green gradient backdrop. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-brand via-brand-dark to-brand-darker p-4">
      <div className="absolute right-0 top-0 h-96 w-96 rounded-full bg-brand opacity-10 blur-3xl" aria-hidden />
      <div className="absolute bottom-0 left-0 h-96 w-96 rounded-full bg-brand opacity-10 blur-3xl" aria-hidden />
      <div className="relative z-10 w-full">{children}</div>
    </div>
  );
}
