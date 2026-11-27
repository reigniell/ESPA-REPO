import { ChevronLeft } from 'lucide-react';
import { SECTIONS } from '../../../backend/modules/evaluation/types.ts';
import { getProposal } from '../api/proposals.ts';
import { useLoad } from '../api/useLoad.ts';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { Button } from '../components/ui/Button.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { Panel } from '../components/ui/Panel.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { EvaluationReport } from '../features/evaluation/EvaluationReport.tsx';
import { ReviewForm } from '../features/proposals/ReviewForm.tsx';
import { ReviewList } from '../features/proposals/ReviewList.tsx';
import { navigate } from '../router.tsx';

/**
 * A concept paper with ESPA's latest evaluation and the faculty reviews. Faculty also get the review form (`canReview`);
 * admins see the same page without it. `backPath` is the proposal list to return to.
 */
export function ProposalReview({ id, backPath, canReview }: { id: number; backPath: string; canReview: boolean }) {
  const { data, error, reload } = useLoad(() => getProposal(id), [id]);

  if (error) return <ErrorMessage message={error} />;
  if (!data) return <Spinner />;

  const { proposal, evaluations, reviews } = data;
  const latest = evaluations[0];

  return (
    <>
      <PageHeader
        title={proposal.title}
        subtitle={[proposal.studentName, proposal.program, proposal.reviewers.length > 0 && `Reviewers: ${proposal.reviewers.map((f) => f.name).join(', ')}`].filter(Boolean).join(' · ')}
        actions={
          <Button variant="secondary" onClick={() => navigate(backPath)}>
            <ChevronLeft size={16} aria-hidden /> Proposals
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <section aria-label="ESPA evaluation">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-brand">ESPA's latest evaluation</h2>
            {latest ? <EvaluationReport evaluation={latest} /> : <Panel className="text-center text-gray-400">The student hasn't run ESPA's evaluation yet.</Panel>}
          </section>

          <details className="border border-gray-200 bg-white p-6" open={!latest}>
            <summary className="cursor-pointer text-sm font-bold uppercase tracking-widest text-brand">Concept paper</summary>
            <div className="mt-4 space-y-6">
              {SECTIONS.map((s) => (
                <section key={s.key}>
                  <h3 className="mb-1 text-sm font-bold text-brand">{s.label}</h3>
                  <p className="whitespace-pre-wrap font-serif text-gray-800">{proposal.sections[s.key] || <span className="italic text-gray-400">Not written.</span>}</p>
                </section>
              ))}
            </div>
          </details>
        </div>

        <aside className="space-y-6">
          {canReview && <ReviewForm proposalId={id} onSaved={reload} />}
          <ReviewList reviews={reviews} />
        </aside>
      </div>
    </>
  );
}
