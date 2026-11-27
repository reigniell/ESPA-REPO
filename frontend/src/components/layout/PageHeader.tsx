import type { ReactNode } from 'react';

/**
 * A page's main heading with the underline bar, an optional line under it, and optional actions (buttons).
 * On wide screens the actions sit on the right; on phones they go under the title and wrap.
 */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:mb-10 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <h1 className="mb-2 text-2xl font-bold uppercase text-brand sm:text-4xl">{title}</h1>
        <div className="h-1 w-20 bg-brand" aria-hidden />
        {subtitle && <p className="mt-3 text-sm uppercase tracking-widest text-gray-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">{actions}</div>}
    </header>
  );
}
