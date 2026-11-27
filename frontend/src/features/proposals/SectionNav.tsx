import { CheckCircle2, Circle } from 'lucide-react';
import { SECTIONS, type ConceptPaper, type SectionKey } from '../../../../backend/modules/evaluation/types.ts';
import { cx } from '../../components/ui/classes.ts';
import { countWords } from './text.ts';

/** The list of concept paper sections, showing which are written and which one is open. */
export function SectionNav({ paper, active, onSelect }: {
  paper: ConceptPaper;
  active: SectionKey;
  onSelect: (key: SectionKey) => void;
}) {
  return (
    <nav aria-label="Concept paper sections" className="border border-gray-200 bg-surface">
      <p className="border-b border-gray-200 p-4 text-xs font-bold uppercase tracking-widest text-brand">Sections</p>
      <ol>
        {SECTIONS.map(({ key, label }, i) => {
          const written = countWords(paper[key]) > 0;
          return (
            <li key={key}>
              <button
                type="button"
                onClick={() => onSelect(key)}
                aria-current={key === active ? 'step' : undefined}
                className={cx(
                  'flex w-full items-center gap-3 border-l-4 px-4 py-3 text-left text-sm transition-colors',
                  key === active ? 'border-brand bg-white font-bold text-brand' : 'border-transparent text-gray-600 hover:bg-white',
                )}
              >
                {written
                  ? <CheckCircle2 size={16} className="shrink-0 text-brand" aria-label="written" />
                  : <Circle size={16} className="shrink-0 text-gray-300" aria-label="not written" />}
                <span>{i + 1}. {label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
