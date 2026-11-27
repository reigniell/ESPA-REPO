import { useState } from 'react';
import { ChevronLeft, PenLine } from 'lucide-react';
import { getProposal } from '../api/proposals.ts';
import { useLoad } from '../api/useLoad.ts';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { Button } from '../components/ui/Button.tsx';
import { cx } from '../components/ui/classes.ts';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { Panel } from '../components/ui/Panel.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { EvaluationReport } from '../features/evaluation/EvaluationReport.tsx';
import { OutlookText } from '../features/evaluation/OutlookText.tsx';
import { VerdictBadge } from '../features/evaluation/VerdictBadge.tsx';
import { ReviewList } from '../features/proposals/ReviewList.tsx';
import { formatDate } from '../features/proposals/text.ts';
import { goBack, navigate } from '../router.tsx';

/** A student's evaluation results for one proposal, with the history of earlier evaluations and any faculty reviews. */
export function EvaluationResult({ id }: { id: number }) {
  const { data, error } = useLoad(() => getProposal(id), [id]);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  if (error) return <ErrorMessage message={error} />;
  if (!data) return <Spinner />;

  const { proposal, evaluations, reviews } = data;
  const selected = evaluations.find((e) => e.id === selectedId) ?? evaluations[0];

  return (
    <>
      <PageHeader
        title={proposal.title}
        actions={
          <>
            <Button variant="secondary" onClick={() => goBack('/student')}>
              <ChevronLeft size={16} aria-hidden /> Back
            </Button>
            <Button onClick={() => navigate(`/student/proposals/${id}`)}>
              <PenLine size={16} aria-hidden /> Revise paper
            </Button>
          </>
        }
      />
      {!selected ? (
        <Panel className="p-12 text-center font-medium text-gray-400">Not evaluated yet. Open the paper and choose Evaluate.</Panel>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <EvaluationReport key={selected.id} evaluation={selected} />
          <aside aria-label="Evaluation history">
            <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-brand">History</h2>
            <ol className="space-y-2">
              {evaluations.map((e, i) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(e.id)}
                    aria-current={e.id === selected.id ? 'true' : undefined}
                    className={cx('w-full border bg-white p-3 text-left transition-colors hover:border-brand', e.id === selected.id ? 'border-brand' : 'border-gray-200')}
                  >
                    <p className="text-xs text-gray-500">#{evaluations.length - i} · {formatDate(e.createdAt)}</p>
                    <p className="mt-1 flex items-center gap-2 font-bold text-brand">
                      {e.finalScore} <VerdictBadge verdict={e.verdict} />
                    </p>
                    <p className="mt-1 text-xs"><OutlookText outlook={e.outlook} /></p>
                  </button>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      )}
      <div className="mt-8"><ReviewList reviews={reviews} /></div>
    </>
  );
}
