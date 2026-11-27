import { useState } from 'react';
import { calibrate } from '../../../../backend/modules/evaluation/calibration.ts';
import { OutlookText } from '../evaluation/OutlookText.tsx';
import { VerdictBadge } from '../evaluation/VerdictBadge.tsx';
import { SAMPLE_RAW_SCORE } from './SampleCard.tsx';

/** The raw scores the AI gave the 23 papers the adjustment was learned from: the only values it gave them. */
export const USUAL_SCORES = [42, 62, 68, 72, 78];

/** Pick one of the AI's usual scores and see the score, verdict and outlook ESPA shows for it, from the app's own `calibrate()`. */
export function ScorePicker() {
  const [raw, setRaw] = useState(SAMPLE_RAW_SCORE);
  const shown = calibrate(raw);

  return (
    <div className="border border-gray-200 bg-white p-4 sm:p-6">
      <fieldset>
        <legend className="mb-3 text-xs font-bold uppercase tracking-widest text-gray-500">The AI’s score</legend>
        {/* Native radios: arrow keys move between them without extra code. */}
        <div className="flex flex-wrap gap-2">
          {USUAL_SCORES.map((score) => (
            <label
              key={score}
              className="cursor-pointer border-2 border-gray-300 px-3 py-2 sm:px-4 text-lg font-bold text-gray-700 hover:border-brand has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand has-[:focus-visible]:ring-offset-2"
            >
              <input type="radio" name="usual-score" value={score} checked={raw === score} onChange={() => setRaw(score)} className="sr-only" />
              {score}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-gray-200 pt-4" aria-live="polite">
        <p className="text-sm text-gray-600">
          ESPA shows <span className="text-3xl font-black text-brand">{shown.score}</span>
        </p>
        <VerdictBadge verdict={shown.verdict} />
        <OutlookText outlook={shown.outlook} className="text-sm" />
      </div>
    </div>
  );
}
