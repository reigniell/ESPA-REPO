import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { SimilarTitle } from '../../../../backend/modules/similarity/types.ts';
import { checkTitle } from '../../api/similarity.ts';

/** Wait this long after the student stops typing before checking. */
const DEBOUNCE_MS = 600;

/** Warns, as the student types, when their title resembles past CCS research. */
export function TitleCheck({ title }: { title: string }) {
  const [matches, setMatches] = useState<SimilarTitle[]>([]);

  useEffect(() => {
    if (!title.trim()) return setMatches([]);
    let cancelled = false;
    const timer = setTimeout(() => {
      checkTitle(title).then((m) => !cancelled && setMatches(m), () => {});
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [title]);

  if (matches.length === 0) return null;
  return (
    <div role="status" className="mt-3 border border-yellow-300 bg-yellow-50 p-4 text-sm">
      <p className="mb-2 flex items-center gap-2 font-bold uppercase tracking-wider text-yellow-800">
        <AlertTriangle size={16} aria-hidden /> Similar titles already exist
      </p>
      <ul className="list-disc space-y-1 pl-5 text-gray-800">
        {matches.map((m, i) => (
          <li key={i}>
            <span className="font-bold">{m.similarityPercent}%</span> · <span className="italic">{m.title}</span>
            <span className="text-gray-500"> ({[m.program, m.year].filter(Boolean).join(', ')})</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
