import type { Review } from '../../../../backend/modules/proposals/types.ts';
import { Panel } from '../../components/ui/Panel.tsx';
import { VerdictBadge } from '../evaluation/VerdictBadge.tsx';
import { formatDate } from './text.ts';

/** Faculty reviews of a proposal, newest first. Renders nothing when there are none. */
export function ReviewList({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return null;
  return (
    <section aria-label="Faculty reviews">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-brand">Faculty reviews</h2>
      <ul className="space-y-4">
        {reviews.map((r) => (
          <li key={r.id}>
            <Panel>
              <p className="flex items-center gap-3">
                <span className="text-2xl font-black text-brand">{r.finalScore}</span>
                <VerdictBadge verdict={r.verdict} />
              </p>
              {r.comments && <p className="mt-3 whitespace-pre-wrap text-sm text-gray-800">{r.comments}</p>}
              <p className="mt-3 text-xs text-gray-500">{r.facultyName} · {formatDate(r.createdAt)}</p>
            </Panel>
          </li>
        ))}
      </ul>
    </section>
  );
}
