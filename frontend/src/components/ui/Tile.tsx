import type { LucideIcon } from 'lucide-react';
import { ChevronRight } from 'lucide-react';

/** A large clickable dashboard tile with an icon, title and short description. */
export function Tile({ title, description, icon: Icon, onClick }: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex h-48 flex-col justify-between border border-gray-200 bg-white p-6 text-left transition-colors hover:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <div>
        {Icon && <Icon className="mb-4 h-8 w-8 text-brand" aria-hidden />}
        <h3 className="text-xl font-bold uppercase tracking-tight text-brand">{title}</h3>
        {description && <p className="mt-1 text-sm text-gray-600">{description}</p>}
      </div>
      <ChevronRight className="h-5 w-5 self-end text-gray-300 transition-all group-hover:translate-x-1 group-hover:text-brand" aria-hidden />
    </button>
  );
}
