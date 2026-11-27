import { FileText, MessagesSquare, Plus } from 'lucide-react';
import { listProposals } from '../api/proposals.ts';
import { useLoad } from '../api/useLoad.ts';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { Panel } from '../components/ui/Panel.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { Tile } from '../components/ui/Tile.tsx';
import { ProposalList } from '../features/proposals/ProposalList.tsx';
import { navigate } from '../router.tsx';

/** The student dashboard: start a new proposal or open an existing one. */
export function MyProposals() {
  const { data: proposals, error } = useLoad(listProposals);

  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="mb-12 grid grid-cols-1 gap-6 md:grid-cols-3">
        <Tile title="New proposal" description="Write a new concept paper" icon={Plus} onClick={() => navigate('/student/proposals/new')} />
        <Tile
          title="My proposals"
          description={proposals ? `${proposals.length} concept paper${proposals.length === 1 ? '' : 's'}` : 'Loading…'}
          icon={FileText}
          onClick={() => document.getElementById('my-proposals')?.scrollIntoView({ behavior: 'smooth' })}
        />
        <Tile title="Brainstorm with AI" description="Chat with an AI that plays the Research Adviser, technical expert or Academic Editor about an idea or title" icon={MessagesSquare} onClick={() => navigate('/student/chat')} />
      </div>

      <section id="my-proposals">
        <h2 className="mb-6 text-xl font-bold uppercase tracking-wide text-brand">My proposals</h2>
        <ErrorMessage message={error} />
        {!proposals && !error && <Spinner />}
        {proposals?.length === 0 && (
          <Panel className="p-12 text-center font-medium text-gray-400">No proposals yet. Create your first one to begin.</Panel>
        )}
        {proposals && <ProposalList proposals={proposals} onOpen={(id) => navigate(`/student/proposals/${id}`)} />}
      </section>
    </>
  );
}
