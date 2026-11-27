import { useEffect, useRef, useState } from 'react';
import { Check, Settings, X } from 'lucide-react';
import type { Reviewer } from '../../../../backend/modules/proposals/types.ts';
import { listFaculty, setReviewers } from '../../api/proposals.ts';
import { useLoad } from '../../api/useLoad.ts';
import { ErrorMessage } from '../../components/ui/ErrorMessage.tsx';

/** Most faculty shown in the menu at once; searching narrows the list. */
const SHOWN = 10;

/**
 * The faculty asked to review the proposal, picked the way GitHub picks reviewers: the gear opens a menu of faculty with a search box,
 * clicking a name toggles it, and the choice is saved when the menu closes. Without `proposalId` (a paper not saved yet)
 * the menu is disabled.
 */
export function ReviewerPicker({ proposalId, assigned }: { proposalId?: number; assigned: Reviewer[] }) {
  const { data: faculty, error: loadError } = useLoad(listFaculty);
  const [saved, setSaved] = useState(assigned);
  const [chosen, setChosen] = useState(() => new Set(assigned.map((p) => p.id)));
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  async function close() {
    setOpen(false);
    setQuery('');
    if (!proposalId) return;
    const before = new Set(saved.map((p) => p.id));
    if (chosen.size === before.size && [...chosen].every((id) => before.has(id))) return;
    setError(null);
    try {
      setSaved((await setReviewers(proposalId, [...chosen])).reviewers);
    } catch (e) {
      setError((e as Error).message);
      setChosen(before);
    }
  }

  // A click outside the menu or Escape closes it, like GitHub's.
  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) close(); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', escape);
    };
  });

  function toggle(id: number) {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  }

  const q = query.trim().toLowerCase();
  // Saved reviewers first, as GitHub lists them; not the live choice, so names don't jump while clicking.
  const savedIds = new Set(saved.map((p) => p.id));
  const matches = (faculty ?? [])
    .filter((f) => f.name.toLowerCase().includes(q))
    .sort((a, b) => Number(savedIds.has(b.id)) - Number(savedIds.has(a.id)));

  return (
    <div ref={box} className="relative border-b border-gray-200 pb-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-brand">Reviewers</h2>
        <button
          type="button"
          onClick={() => (open ? close() : setOpen(true))}
          aria-expanded={open}
          aria-label="Edit reviewers"
          disabled={!proposalId}
          title={proposalId ? undefined : 'Save your paper first'}
          className="p-1 text-gray-500 hover:text-brand disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-gray-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Settings size={16} aria-hidden />
        </button>
      </div>

      {saved.length === 0
        ? <p className="mt-2 text-sm text-gray-500">{proposalId ? 'No reviewers yet.' : 'Save your paper to request reviewers.'}</p>
        : <ul className="mt-2 space-y-1">{saved.map((p) => <li key={p.id} className="text-sm font-medium text-gray-800">{p.name}</li>)}</ul>}
      <ErrorMessage message={loadError ?? error} />

      {open && (
        <div className="absolute right-0 z-10 mt-2 w-full border border-gray-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2">
            <p className="text-xs font-bold text-gray-900">Request a review from</p>
            <button type="button" onClick={close} aria-label="Close" className="text-gray-400 hover:text-gray-700"><X size={14} aria-hidden /></button>
          </div>
          <div className="border-b border-gray-200 p-2">
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search faculty"
              aria-label="Search faculty"
              className="w-full border border-gray-200 px-2 py-1 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand"
            />
          </div>
          <ul role="listbox" aria-multiselectable aria-label="Faculty">
            {matches.slice(0, SHOWN).map((f) => (
              <li key={f.id} role="option" aria-selected={chosen.has(f.id)}>
                <button type="button" onClick={() => toggle(f.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-gray-800 hover:bg-green-50">
                  <Check size={14} className={chosen.has(f.id) ? 'text-brand' : 'invisible'} aria-hidden />
                  <span className="min-w-0">{f.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {faculty && matches.length === 0 && <p className="px-3 py-2 text-sm text-gray-500">{faculty.length === 0 ? 'No faculty accounts yet.' : 'No faculty match.'}</p>}
          {matches.length > SHOWN && <p className="border-t border-gray-200 px-3 py-2 text-xs text-gray-500">{matches.length - SHOWN} more: search to find them.</p>}
        </div>
      )}
    </div>
  );
}
