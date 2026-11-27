import { Database, FileText, Users } from 'lucide-react';
import type { Verdict } from '../../../backend/modules/evaluation/types.ts';
import { getOverview } from '../api/admin.ts';
import { useLoad } from '../api/useLoad.ts';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { Panel } from '../components/ui/Panel.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { Tile } from '../components/ui/Tile.tsx';
import { VerdictBadge } from '../features/evaluation/VerdictBadge.tsx';
import { navigate } from '../router.tsx';

function Stat({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return (
    <Panel>
      <p className="text-xs font-bold uppercase tracking-widest text-gray-500">{label}</p>
      <p className="mt-2 text-4xl font-black text-brand">{value}</p>
      {detail && <p className="mt-1 text-xs text-gray-500">{detail}</p>}
    </Panel>
  );
}

/** The admin dashboard: totals, and links to users, proposals and past research. */
export function AdminOverview() {
  const { data: o, error } = useLoad(getOverview);

  return (
    <>
      <PageHeader title="Overview" />
      <ErrorMessage message={error} />
      {!o && !error && <Spinner />}
      {o && (
        <div className="mb-12 space-y-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <Stat label="Users" value={o.users.student + o.users.faculty + o.users.admin} detail={`${o.users.student} students · ${o.users.faculty} faculty · ${o.users.admin} admins`} />
            <Stat label="Proposals" value={o.proposals} detail={`${o.evaluations} ESPA evaluations · ${o.reviews} faculty reviews`} />
            <Stat label="Past research" value={o.pastResearch} detail={`${o.withAbstract} with an abstract`} />
          </div>
          <Panel>
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-gray-500">Proposals by latest ESPA verdict</p>
            <ul className="flex flex-wrap gap-6">
              {(Object.entries(o.latestVerdicts) as [Verdict | 'Not evaluated', number][]).map(([verdict, n]) => (
                <li key={verdict} className="flex items-center gap-2">
                  <span className="text-2xl font-black text-brand">{n}</span>
                  {verdict === 'Not evaluated' ? <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Not evaluated</span> : <VerdictBadge verdict={verdict} />}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <Tile title="Users" description="Create faculty and admin accounts, reset passwords" icon={Users} onClick={() => navigate('/admin/users')} />
        <Tile title="Proposals" description="Every student's concept papers, evaluations and reviews" icon={FileText} onClick={() => navigate('/admin/proposals')} />
        <Tile title="Past research" description="View and import the past CCS research used by the duplicate checks" icon={Database} onClick={() => navigate('/admin/data')} />
      </div>
    </>
  );
}
