import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { CALIBRATION, PASS_MARK, calibrate } from '../../../../backend/modules/evaluation/calibration.ts';
import { normalCdf } from '../../../../backend/modules/evaluation/metrics.ts';
import { CalibrationDiagram } from './Diagrams.tsx';
import { num } from './format.ts';
import { SAMPLE_RAW_SCORE } from './SampleCard.tsx';
import { USUAL_SCORES } from './ScorePicker.tsx';

// Every number derived from the calibration is computed from the app's own constants, so a refit can't leave
// this page behind. The test results are fixed history (SPEC "Trained calibration", "Calibrated score evaluated
// like the raw score") and are written in.
const { a, b, sigma } = CALIBRATION;
/** A raw score the AI has given in other runs, above every paper the line was fitted on. */
const BEYOND_FIT = 82;

/** The calibration line's unrounded value for a raw score. */
const line = (raw: number) => a * raw + b;

function Part({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-bold uppercase tracking-widest text-brand">{n}. {title}</h3>
      {children}
    </section>
  );
}

/** A formula on its own line; it scrolls inside its box on a narrow screen instead of widening the page. */
function Formula({ children }: { children: ReactNode }) {
  return <p className="overflow-x-auto whitespace-nowrap bg-surface px-3 py-2 font-serif text-[15px] text-gray-900">{children}</p>;
}

/** The worked example for the sample paper's raw score. */
function WorkedExample() {
  const value = line(SAMPLE_RAW_SCORE);
  const z = (PASS_MARK - value) / sigma;
  const shown = calibrate(SAMPLE_RAW_SCORE);
  return (
    <>
      <Formula><var>a</var> · {SAMPLE_RAW_SCORE} + <var>b</var> = {num(a, 3)} × {SAMPLE_RAW_SCORE} {b < 0 ? '−' : '+'} {num(Math.abs(b), 3)} = {num(value, 1)} → shown as <strong>{shown.score}</strong></Formula>
      <Formula><var>z</var> = ({PASS_MARK} − {num(value, 1)}) / {num(sigma, 3)} = {num(z, 2)}; &nbsp; pass chance = 1 − Φ({num(z, 2)}) = 1 − {num(normalCdf(z), 2)} = <strong>{shown.passChance}%</strong> → {shown.outlook}</Formula>
    </>
  );
}

/** The conversion for each raw score the AI gave the 23 papers. */
function ConversionTable() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[30rem] text-left text-sm">
        <thead className="border-b border-gray-300 text-xs uppercase tracking-widest text-gray-500">
          <tr><th className="py-2 pr-3">AI’s score</th><th className="pr-3"><var className="normal-case">a</var>·raw + <var className="normal-case">b</var></th><th className="pr-3">Shown</th><th className="pr-3">Verdict</th><th className="pr-3">Pass chance</th><th>Outlook</th></tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {USUAL_SCORES.map((raw) => {
            const shown = calibrate(raw);
            return (
              <tr key={raw}>
                <td className="py-2 pr-3 font-bold">{raw}</td><td className="pr-3">{num(line(raw), 1)}</td><td className="pr-3 font-bold">{shown.score}</td>
                <td className="pr-3">{shown.verdict}</td><td className="pr-3">{shown.passChance}%</td><td>{shown.outlook}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** "The math behind the score": the model, its fit and its test, closed until tapped (SPEC "How it works page"). */
export function PanelistMath() {
  return (
    <details className="group mt-10 border border-gray-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 font-bold uppercase tracking-wide text-brand hover:bg-surface sm:p-6 [&::-webkit-details-marker]:hidden">
        The math behind the score
        <ChevronDown size={20} className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="space-y-8 border-t border-gray-200 p-4 text-sm leading-relaxed text-gray-700 sm:p-6">
        <CalibrationDiagram />
        <Part n={1} title="The raw score">
          <p>
            Qwen 3.5 9B, an open model with 9 billion parameters, runs on the ESPA computer through Ollama, at temperature 0 and with its
            hidden reasoning (“thinking”) off, using the final prompt fixed on 22 October 2026. It writes its feedback first, then one score
            from 0 to 100. On the 23 papers below it gave only five values: 42 (3 papers), 62 (7), 68 (6), 72 (6) and 78 (1).
          </p>
        </Part>

        <Part n={2} title="The model">
          <p>The panel’s score is treated as a straight line in the AI’s score, plus noise:</p>
          <Formula><var>panel</var> = <var>a</var> · <var>raw</var> + <var>b</var> + <var>ε</var>, &nbsp; <var>ε</var> ~ N(0, <var>σ</var><sup>2</sup>)</Formula>
          <p>
            This is a censored (Tobit) regression: for some papers we only know that the outcome lies beyond a limit. The panel writes a score
            only for papers it approves; for a Disapproved paper we know just that its score was below {PASS_MARK}.
          </p>
        </Part>

        <Part n={3} title="Fitting it">
          <p>
            The fit uses 23 past concept papers with known panel results (16 from 2025 and 7 from 2026). Each of the 11 scored papers contributes the
            normal density of its panel average; each of the 12 Disapproved papers contributes the probability that its score was below {PASS_MARK}:
          </p>
          <Formula>scored: &nbsp; (1/<var>σ</var>) φ((<var>panel</var> − <var>a</var>·<var>raw</var> − <var>b</var>) / <var>σ</var>)</Formula>
          <Formula>Disapproved: &nbsp; Φ(({PASS_MARK} − (<var>a</var>·<var>raw</var> + <var>b</var>)) / <var>σ</var>)</Formula>
          <p>
            Both symbols describe the bell curve of the normal distribution. φ (small phi) is the curve’s height at a point: the higher it is, the likelier
            that result. Φ (capital phi) is the share of the curve below a point: the chance that a result falls below it. For example, Φ(0) = 50%.
          </p>
          <p>
            <var>a</var>, <var>b</var> and <var>σ</var> are the values that make the 23 papers’ results most likely (maximum likelihood: the largest sum of
            the logs of these 23 terms). The fit gives <var>a</var> = {num(a, 3)}, <var>b</var> = {num(b, 3)} and <var>σ</var> = {num(sigma, 3)}.
          </p>
        </Part>

        <Part n={4} title="From the line to what ESPA shows">
          <Formula>score = round(<var>a</var>·<var>raw</var> + <var>b</var>), kept within 0–100</Formula>
          <Formula>pass chance = 1 − Φ(({PASS_MARK} − (<var>a</var>·<var>raw</var> + <var>b</var>)) / <var>σ</var>)</Formula>
          <p>
            Φ gives the chance that the panel’s score falls below {PASS_MARK}, so 1 − Φ is the chance that it reaches {PASS_MARK}.
            The number inside Φ, written <var>z</var> below, says how many <var>σ</var> the pass mark is from the line.
          </p>
          <p>
            The verdict is the Rating Sheet band the score falls in. The outlook comes from the pass chance: Likely to pass at 65% or more,
            Uncertain from 35%, Unlikely below 35%.
          </p>
        </Part>

        <Part n={5} title={`Worked example: the AI gives ${SAMPLE_RAW_SCORE}`}>
          <WorkedExample />
          <p>The same for every score the AI gave the 23 papers:</p>
          <ConversionTable />
        </Part>

        <Part n={6} title="Why this shape">
          <ul className="list-disc space-y-1 pl-5">
            <li>An earlier straight-line fit used only the scored papers, all between 85 and 98, and predicted about 93 for everything. Counting the Disapproved papers as “below {PASS_MARK}” is what lets the line reach low scores.</li>
            <li>One input only, the AI’s score: 23 papers can’t support more, and every input added is one more way to memorise them.</li>
            <li>The line only moves and stretches the AI’s scores, so it keeps their order: papers the AI ties stay tied.</li>
          </ul>
        </Part>

        <Part n={7} title="How it was tested">
          <p>
            Leave-one-out: the line was refitted 23 times, each time without one paper, and that paper was predicted by the line that never saw it.
            The rules were fixed before the test was run.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Pass or fail at {PASS_MARK}:</strong> right for 17 of 23 papers, against 12 for a guess from the paper’s length and 12 for always giving the most common answer. Passed.</li>
            <li><strong>Score error</strong> on the 11 scored papers: 8.55 points on average, against 5.59 for simply guessing the other scored papers’ average. <strong>It failed this rule.</strong> It was adopted anyway because the System Expert asked for a model trained on the project’s data.</li>
            <li><strong>Compared with the raw score</strong>, evaluated the same way: on the 6 scored papers from 2026 the average error fell from 14.1 to 3.8 points, still not below the 3.1 of guessing the panel’s average. On the 20 papers from 2025, the verdict matched the panel’s for 65% of papers, down from 75%.</li>
          </ul>
        </Part>

        <Part n={8} title="What it can’t do">
          <ul className="list-disc space-y-1 pl-5">
            <li>It can’t fix the AI’s mistakes, because it keeps the AI’s order. One Disapproved paper got a raw 72, like five approved papers, so it is shown {calibrate(72).score} like them.</li>
            <li>Above 78 it has no papers to learn from. A raw {BEYOND_FIT}, which the AI has given in other runs, is shown as {calibrate(BEYOND_FIT).score}.</li>
            <li>23 papers is few: the slope <var>a</var> could plausibly be anywhere from 0.82 to 2.46 (95% interval). It becomes trustworthy only once papers collected later are scored under a test fixed in advance.</li>
          </ul>
        </Part>

        <Part n={9} title="What was not trained">
          <p>
            Qwen itself. Only the three numbers above were fitted. Fine-tuning Qwen on the project’s papers (QLoRA) was tried, and couldn’t run on the free
            T4 GPU available: it ran out of memory at the first training step, at both 9B and 4B.
          </p>
        </Part>

        <Part n={10} title="Sources">
          <ul className="list-disc space-y-1 pl-5">
            <li>Tobin, J. (1958). Estimation of relationships for limited dependent variables. <em>Econometrica</em>, 26(1), 24–36.</li>
            <li>Cameron, A. C., &amp; Trivedi, P. K. (2022). <em>Microeconometrics using Stata</em> (2nd ed., Vol. II, ch. 19, “Tobit and selection models”). Stata Press.</li>
          </ul>
        </Part>
      </div>
    </details>
  );
}
