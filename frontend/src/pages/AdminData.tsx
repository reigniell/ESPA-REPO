import { ChevronLeft } from 'lucide-react';
import { listResearch } from '../api/admin.ts';
import { useLoad } from '../api/useLoad.ts';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { Button } from '../components/ui/Button.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { Panel } from '../components/ui/Panel.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { DatasetImport } from '../features/admin/DatasetImport.tsx';
import { navigate } from '../router.tsx';

/** Admins view and import the past CCS research used by the duplicate checks. */
export function AdminData() {
  const research = useLoad(listResearch);

  return (
    <>
      <PageHeader
        title="Past research"
        subtitle={research.data && `${research.data.length} studies · ${research.data.filter((r) => r.abstract).length} with an abstract`}
        actions={<Button variant="secondary" onClick={() => navigate('/admin')}><ChevronLeft size={16} aria-hidden /> Overview</Button>}
      />
      <div className="space-y-4">
        <p className="max-w-3xl text-sm text-gray-600">
          Past CCS theses and research. Every proposal title is compared with these titles (40% or more similar shows a warning), and the
          studies closest to a proposal&apos;s title and main sections go to the AI model, which compares the ideas using the abstracts.
          File format: a CSV with the columns <code>code, title, abstract, program, year</code>, like <code>datasets/to_collect/past_research.csv</code>.
          Codes already present are skipped.
        </p>
        <DatasetImport onImported={research.reload} />
        <ErrorMessage message={research.error} />
        {!research.data && !research.error && <Spinner />}
        {research.data && (
          <Panel className="relative max-h-[32rem] overflow-auto p-0">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="sticky top-0 border-b border-gray-200 bg-white text-xs uppercase tracking-wider text-brand">
                <tr><th className="p-3">Code</th><th className="p-3">Title</th><th className="p-3">Program</th><th className="p-3">Year</th><th className="p-3">Abstract</th></tr>
              </thead>
              <tbody>
                {research.data.map((r) => (
                  <tr key={r.code} className="border-b border-gray-100 align-top last:border-0">
                    <td className="whitespace-nowrap p-3 text-gray-600">{r.code}</td>
                    <td className="p-3 text-gray-900"><p className="max-w-xs">{r.title}</p></td>
                    <td className="p-3 text-gray-600">{r.program}</td>
                    <td className="p-3 text-gray-600">{r.year ?? '—'}</td>
                    <td className="p-3 text-gray-600"><p className="line-clamp-3 max-w-md">{r.abstract || '—'}</p></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        )}
      </div>
    </>
  );
}
