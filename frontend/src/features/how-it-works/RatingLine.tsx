import { useEffect, useState } from 'react';
import { VERDICT_BANDS } from '../../../../backend/modules/evaluation/types.ts';
import { cx } from '../../components/ui/classes.ts';

// Same colours as VerdictBadge; each band is also named in text, so colour isn't the only cue.
const FILL = { Approved: 'bg-green-200', 'Approved with Revisions': 'bg-yellow-200', Disapproved: 'bg-red-200' } as const;

/** The Rating Sheet bands from low to high, each with where it starts and ends on 0–100 and a short label. */
const BANDS = [...VERDICT_BANDS].reverse().map((band, i, all) => {
  const end = all[i + 1]?.minScore ?? 101;
  const range = band.minScore === 0 ? `below ${end}` : end > 100 ? `${band.minScore}+` : `${band.minScore}–${end - 1}`;
  return { ...band, end: Math.min(end, 100), range };
});

/**
 * The Rating Sheet's 0–100 line with its verdict bands. A dot starts at the AI's raw score and slides to the
 * adjusted one once `play` is set (its step is on screen), and stays there; the raw score stays marked.
 * Reduced motion skips the slide.
 */
export function RatingLine({ raw, adjusted, play }: { raw: number; adjusted: number; play: boolean }) {
  const [moved, setMoved] = useState(false);
  // One frame at the raw score first, so the browser has a starting point to slide from.
  useEffect(() => {
    if (!play) return;
    const frame = requestAnimationFrame(() => setMoved(true));
    return () => cancelAnimationFrame(frame);
  }, [play]);
  // VERDICT_BANDS runs high to low, so the first band the score reaches is its verdict (as computeVerdict does).
  const band = BANDS.find((b) => b.verdict === VERDICT_BANDS.find((v) => adjusted >= v.minScore)!.verdict)!;

  return (
    <figure className="space-y-2">
      <div role="img" aria-label={`Rating Sheet line: the AI's score ${raw}, adjusted to ${adjusted}, in ${band.verdict}`} className="relative pb-5 pt-6">
        <div className="flex h-3 overflow-hidden">
          {BANDS.map((b) => (
            <div key={b.verdict} className={FILL[b.verdict]} style={{ width: `${b.end - b.minScore}%` }} />
          ))}
        </div>
        {/* The raw score stays marked once the dot has moved. */}
        <span className="absolute top-6 h-3 w-0.5 -translate-x-1/2 bg-gray-500" style={{ left: `${raw}%` }} aria-hidden />
        <span className="absolute top-0 -translate-x-1/2 text-xs text-gray-500" style={{ left: `${raw}%` }} aria-hidden>{raw}</span>
        <span
          className="absolute top-0 -translate-x-1/2 text-xs font-bold text-brand transition-[left] duration-700 ease-out motion-reduce:transition-none"
          style={{ left: `${moved ? adjusted : raw}%` }}
          hidden={!moved}
          aria-hidden
        >
          {adjusted}
        </span>
        <span
          className="absolute top-[1.125rem] h-5 w-5 -translate-x-1/2 rounded-full border-2 border-white bg-brand shadow transition-[left] duration-700 ease-out motion-reduce:transition-none"
          style={{ left: `${moved ? adjusted : raw}%` }}
          aria-hidden
        />
        {[0, ...BANDS.slice(1).map((b) => b.minScore), 100].map((tick) => (
          // The end labels sit inside the line instead of hanging off its edges.
          <span key={tick} className={cx('absolute bottom-0 text-[10px] text-gray-500', tick === 0 ? '' : tick === 100 ? '-translate-x-full' : '-translate-x-1/2')} style={{ left: `${tick}%` }} aria-hidden>{tick}</span>
        ))}
      </div>
      <figcaption className="flex flex-col gap-1 text-[11px] text-gray-600">
        {BANDS.map((b) => (
          <span key={b.verdict} className={cx('inline-flex items-center gap-1', b === band && 'font-bold text-gray-900')}>
            <span className={cx('h-2 w-2', FILL[b.verdict])} aria-hidden /> {b.verdict} ({b.range})
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
