import { useState, type ChangeEvent } from 'react';
import { Upload } from 'lucide-react';
import { importResearch } from '../../api/admin.ts';
import { buttonClass } from '../../components/ui/Button.tsx';
import { cx } from '../../components/ui/classes.ts';
import { useConfirm } from '../../components/ui/ConfirmDialog.tsx';
import { ErrorMessage } from '../../components/ui/ErrorMessage.tsx';

/** Imports a past-research CSV file (the format of `datasets/to_collect/past_research.csv`). Calls `onImported` so the list can refresh. */
export function DatasetImport({ onImported }: { onImported: () => void }) {
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { confirm, dialog } = useConfirm();

  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // so choosing the same file again re-imports it
    if (!file) return;
    if (replace && !(await confirm({ title: 'Replace all past research?', message: `Every existing record will be replaced with the records in ${file.name}. This can't be undone.`, confirmLabel: 'Replace records' }))) return;
    setBusy(true);
    setResult(null);
    setError(null);
    try {
      const { added, skipped } = await importResearch(await file.text(), replace);
      setResult(`${file.name}: ${added} added, ${skipped} already present`);
      onImported();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        <label className={cx(buttonClass(), 'cursor-pointer focus-within:ring-2 focus-within:ring-brand focus-within:ring-offset-2')}>
          <Upload size={16} aria-hidden /> {busy ? 'Importing…' : 'Import CSV file'}
          <input type="file" accept=".csv,text/csv" className="sr-only" disabled={busy} onChange={importFile} />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} className="accent-brand" />
          Replace existing records (e.g. sample data with real data)
        </label>
      </div>
      {result && <p role="status" className="text-sm font-medium text-brand">{result}</p>}
      <ErrorMessage message={error} />
      {dialog}
    </div>
  );
}
