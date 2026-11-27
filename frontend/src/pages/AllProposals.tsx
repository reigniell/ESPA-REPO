import { ChevronLeft } from 'lucide-react';
import { listProposals } from '../api/proposals.ts';
import { useLoad } from '../api/useLoad.ts';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { Button } from '../components/ui/Button.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { Panel } from '../components/ui/Panel.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { useAuth } from '../features/auth/AuthProvider.tsx';
import { ProposalList } from '../features/proposals/ProposalList.tsx';
import { navigate } from '../router.tsx';

/**
 * The proposals the server lets this user see, most recently edited first: for faculty, the papers students asked them to
 * review (the faculty dashboard); for admins, everyone's (the admin's Proposals page). `basePath` is where each opens;
 * `backPath` adds a back button (admins).
 */
export function AllProposals({ basePath, backPath }: { basePath: string; backPath?: string }) {
  const { user } = useAuth();
  const { data: proposals, error } = useLoad(listProposals);
  const faculty = user!.role === 'faculty';

  return (
    <>
      <PageHeader
        title={faculty ? 'Papers to review' : 'All proposals'}
        actions={backPath && <Button variant="secondary" onClick={() => navigate(backPath)}><ChevronLeft size={16} aria-hidden /> Overview</Button>}
      />
      <ErrorMessage message={error} />
      {!proposals && !error && <Spinner />}
      {proposals?.length === 0 && (
        <Panel className="p-12 text-center font-medium text-gray-400">{faculty ? 'No student has asked you to review their paper yet.' : 'No proposals have been submitted yet.'}</Panel>
      )}
      {proposals && <ProposalList proposals={proposals} onOpen={(id) => navigate(`${basePath}/${id}`)} showStudent />}
    </>
  );
}
