import { BadgeCheck, ChevronRight, Clock } from 'lucide-react';
import type { Outlook } from '../../../../backend/modules/evaluation/calibration.ts';
import type { Verdict } from '../../../../backend/modules/evaluation/types.ts';
import type { ProposalSummary } from '../../../../backend/modules/proposals/types.ts';
import { OutlookText } from '../evaluation/OutlookText.tsx';
import { VerdictBadge } from '../evaluation/VerdictBadge.tsx';
import { formatDate } from './text.ts';

/** A labelled score and verdict: "Faculty review", or "ESPA estimate" with its calibrated outlook underneath. */
function Result({ label, score, verdict, outlook }: { label: string; score: number | null; verdict: Verdict; outlook?: Outlook | null }) {
  return (
    <div className="flex flex-col gap-1 sm:items-end">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">{label}</span>
        <span className="font-bold text-brand">{score}</span>
        <VerdictBadge verdict={verdict} />
      </div>
      {outlook && <OutlookText outlook={outlook} className="text-xs" />}
    </div>
  );
}

/** A clickable list of proposals with their latest faculty review and ESPA score. `showStudent` adds who wrote each one (for faculty and admins). */
export function ProposalList({ proposals, onOpen, showStudent = false }: {
  proposals: ProposalSummary[];
  onOpen: (id: number) => void;
  showStudent?: boolean;
}) {
  return (
    <ul className="grid grid-cols-1 gap-4">
      {proposals.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => onOpen(p.id)}
            className="flex w-full items-center gap-3 border border-gray-200 bg-white p-4 text-left sm:p-5 transition-colors hover:border-brand"
          >
            {/* On phones the score goes under the title, so a long title keeps the full width. */}
            <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold uppercase text-brand">{p.title}</h3>
                <p className="mt-1 text-xs uppercase tracking-widest text-gray-500">
                  {showStudent && `${p.studentName} · ${p.program} · `}Last edited {formatDate(p.updatedAt)}
                </p>
                {showStudent && p.reviewers.length > 0 && (
                  <p className="mt-1 text-xs text-gray-500">Reviewers: {p.reviewers.map((f) => f.name).join(', ')}</p>
                )}
                {p.latestReview ? (
                  <p className="mt-2 flex items-center gap-1 text-xs font-bold text-brand">
                    <BadgeCheck size={14} className="shrink-0" aria-hidden />
                    <span className="min-w-0">Reviewed by {p.latestReview.facultyName}{p.reviewCount > 1 && ` · ${p.reviewCount} reviews`}</span>
                  </p>
                ) : p.reviewers.length > 0 && (
                  <p className="mt-2 flex items-center gap-1 text-xs text-gray-500">
                    <Clock size={14} aria-hidden /> Waiting for a faculty review
                  </p>
                )}
              </div>
              {(p.latestReview || p.latestVerdict) && (
                <div className="flex shrink-0 flex-col gap-2">
                  {p.latestReview && <Result label="Faculty review" score={p.latestReview.finalScore} verdict={p.latestReview.verdict} />}
                  {p.latestVerdict && <Result label="ESPA estimate" score={p.latestScore} verdict={p.latestVerdict} outlook={p.latestOutlook} />}
                </div>
              )}
            </div>
            <ChevronRight className="shrink-0 text-gray-300" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
