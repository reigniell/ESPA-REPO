import type { ReactNode } from 'react';
import { CALIBRATION, PASS_MARK, calibrate } from '../../../../backend/modules/evaluation/calibration.ts';
import { num } from './format.ts';
import { SAMPLE_RAW_SCORE } from './SampleCard.tsx';

// The two flowcharts (SPEC "How it works page"), laid out as a conceptual framework: input, process, output. The thesis
// figures are captures of these, so scripts/capture_diagrams.py redraws them after a refit. Numbers come from the app's
// constants.
const { a, b, sigma } = CALIBRATION;
const sample = calibrate(SAMPLE_RAW_SCORE);
/** Every chart is this wide, so one drawing stays readable from a phone to a printed page. */
const WIDTH = 440;

const sum = `${num(a, 3)} × ${SAMPLE_RAW_SCORE} ${b < 0 ? '−' : '+'} ${num(Math.abs(b), 3)}`;
const value = num(a * SAMPLE_RAW_SCORE + b, 1);

/** Centred lines of text; the first is the bold title. */
function Lines({ cx, cy, lines, filled }: { cx: number; cy: number; lines: string[]; filled?: boolean }) {
  const top = cy - (lines.length * 16) / 2 + 12;
  return (
    <>
      {lines.map((text, i) => (
        <text key={text} x={cx} y={top + i * 16} textAnchor="middle" fontSize={i ? 12 : 13} fontWeight={i ? 400 : 700} className={filled ? 'fill-white' : i ? 'fill-gray-700' : 'fill-brand'}>{text}</text>
      ))}
    </>
  );
}

function Box({ x, y, w, h, lines, filled }: { x: number; y: number; w: number; h: number; lines: string[]; filled?: boolean }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} strokeWidth={1.5} className={filled ? 'fill-brand stroke-brand' : 'fill-white stroke-brand'} />
      <Lines cx={x + w / 2} cy={y + h / 2} lines={lines} filled={filled} />
    </>
  );
}

/** A line through the given points, with an arrowhead at the last one. */
function Arrow({ points }: { points: [number, number][] }) {
  const [x0, y0] = points[points.length - 2];
  const [x1, y1] = points[points.length - 1];
  const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  return (
    <>
      <polyline points={points.join(' ')} fill="none" strokeWidth={1.5} className="stroke-brand" />
      <path d="M-8 -4.5 L0 0 L-8 4.5 Z" className="fill-brand" transform={`translate(${x1} ${y1}) rotate(${angle})`} />
    </>
  );
}

function Label({ x, y, children, anchor = 'start' }: { x: number; y: number; children: string; anchor?: 'start' | 'end' | 'middle' }) {
  return <text x={x} y={y} fontSize={11} fontStyle="italic" className="fill-gray-700" textAnchor={anchor}>{children}</text>;
}

/** One of the framework's horizontal bands, named on its left edge. */
function Band({ y, h, name }: { y: number; h: number; name: string }) {
  return (
    <>
      <rect x={0} y={y} width={WIDTH} height={h} className="fill-surface stroke-gray-300" />
      <rect x={0} y={y} width={22} height={h} className="fill-brand" />
      <text transform={`translate(15 ${y + h / 2}) rotate(-90)`} textAnchor="middle" fontSize={11} fontWeight={700} letterSpacing={1.5} className="fill-white">{name}</text>
    </>
  );
}

/**
 * The chart with its title. Screen readers get `steps` as a list instead of the drawing; so does anyone seeing the chart
 * narrow, under it, where its text is small. That goes by the chart's width, since the math section is narrower than the
 * screen. The drawing also shrinks to fit a short screen, but not below 26rem.
 */
function Chart({ title, intro, height, steps, children }: { title: string; intro: string; height: number; steps: string[]; children: ReactNode }) {
  return (
    <figure className="border border-gray-200 bg-white p-2 [container-type:inline-size] sm:p-4">
      <figcaption className="mx-auto mb-3 max-w-md text-sm leading-snug text-gray-700">
        <span className="block font-bold uppercase tracking-wide text-brand">{title}</span>
        <span className="mt-1 block">{intro}</span>
      </figcaption>
      <svg viewBox={`-1 -1 ${WIDTH + 2} ${height + 2}`} className="mx-auto block max-h-[max(26rem,calc(100svh-13rem))] w-full max-w-md" aria-hidden>{children}</svg>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-gray-700 [@container(min-width:25rem)]:sr-only">{steps.map((step) => <li key={step}>{step}</li>)}</ol>
    </figure>
  );
}

/** The whole path: a paper's text reaches the AI, and only the score reaches the calibration. */
export function WholePathDiagram() {
  return (
    <Chart
      title="The whole path"
      intro={`How a paper becomes a result, with a made-up paper the AI scores ${SAMPLE_RAW_SCORE}. The dark box is the only part that was trained.`}
      height={582}
      steps={[
        'Input: the student’s concept paper. Its text goes to the checks.',
        'Is there enough to read? If not, the paper is sent back to finish.',
        'If so, it is checked against past studies, and matches become warnings.',
        'The AI, Qwen, reads the paper’s text. It writes feedback and gives one score.',
        'The written feedback goes straight to the student.',
        `Only the score goes on, never the paper’s text: a raw score of ${SAMPLE_RAW_SCORE}.`,
        `The calibration, the only trained part, works it out: ${sum} = ${value}.`,
        `Output: the feedback, and a score of ${sample.score}, ${sample.verdict}, ${sample.outlook}.`,
      ]}
    >
      <Band y={0} h={70} name="INPUT" />
      <Band y={78} h={392} name="PROCESS" />
      <Band y={478} h={104} name="OUTPUT" />

      <Box x={110} y={12} w={200} h={46} lines={['Concept paper', 'Written by the student']} />
      <Arrow points={[[210, 58], [210, 96]]} />
      <Label x={218} y={92}>The paper’s text</Label>

      <polygon points="210,96 288,130 210,164 132,130" strokeWidth={1.5} className="fill-white stroke-brand" />
      <Lines cx={210} cy={130} lines={['Enough to read?']} />
      <Arrow points={[[288, 130], [332, 130]]} />
      <Label x={308} y={124} anchor="middle">No</Label>
      <Box x={332} y={108} w={98} h={44} lines={['Sent back', 'To be finished']} />
      <Arrow points={[[210, 164], [210, 188]]} />
      <Label x={218} y={180}>Yes</Label>

      <Box x={110} y={188} w={200} h={46} lines={['Check past studies', 'Matches become warnings']} />
      <Arrow points={[[210, 234], [210, 256]]} />
      <Label x={218} y={249}>The paper’s text</Label>

      <Box x={60} y={256} w={300} h={46} lines={['The AI (Qwen) reads the paper']} />
      <Arrow points={[[110, 302], [110, 496]]} />
      <Label x={102} y={392} anchor="end">Feedback</Label>
      <Arrow points={[[300, 302], [300, 336]]} />
      <Label x={308} y={323}>Score only, not the text</Label>
      <Box x={215} y={336} w={170} h={36} lines={[`Raw score: ${SAMPLE_RAW_SCORE}`]} />
      <Arrow points={[[300, 372], [300, 396]]} />
      <Box x={195} y={396} w={210} h={54} filled lines={['The calibration (trained)', `${sum} = ${value}`]} />
      <Arrow points={[[300, 450], [300, 496]]} />

      <Box x={35} y={496} w={150} h={74} lines={['Feedback', 'Weaknesses with quotes,', 'strengths and a plan']} />
      <Box x={195} y={496} w={210} h={74} lines={[`Score: ${sample.score}`, sample.verdict, sample.outlook]} />
    </Chart>
  );
}

/** The calibration on its own: what it was trained on and what it does with one score. */
export function CalibrationDiagram() {
  return (
    <Chart
      title="The trained calibration"
      intro="How it was trained, and what it does with one score. It never reads a paper, only scores."
      height={348}
      steps={[
        `Training input, done once: 23 past papers, each with the AI’s score and the panel’s result. 11 have a panel score; 12 were Disapproved, so their score is only known to be below ${PASS_MARK}.`,
        'Training process: fit the censored line and spread that make those 23 results most likely.',
        `Training output: three fixed numbers, a = ${num(a, 3)}, b = ${num(b, 3)} and σ = ${num(sigma, 3)}.`,
        `Using it, input: one raw score, ${SAMPLE_RAW_SCORE}.`,
        `Using it, process: apply the three numbers: ${sum} = ${value}, and σ gives the pass chance.`,
        `Using it, output: score ${sample.score}, ${sample.verdict}, pass chance ${sample.passChance}%, ${sample.outlook}.`,
      ]}
    >
      <text x={125} y={16} textAnchor="middle" fontSize={13} fontWeight={700} className="fill-brand">Training (done once)</text>
      <text x={342} y={16} textAnchor="middle" fontSize={13} fontWeight={700} className="fill-brand">Using it (every score)</text>
      <Band y={26} h={102} name="INPUT" />
      <Band y={136} h={102} name="PROCESS" />
      <Band y={246} h={102} name="OUTPUT" />

      <Box x={32} y={36} w={186} h={82} lines={['23 past papers', 'AI’s score + panel’s result', '11 with a panel score', `12 Disapproved: below ${PASS_MARK}`]} />
      <Box x={254} y={52} w={176} h={50} lines={['One raw score', String(SAMPLE_RAW_SCORE)]} />
      <Arrow points={[[125, 118], [125, 150]]} />
      <Arrow points={[[342, 102], [342, 150]]} />

      <Box x={32} y={150} w={186} h={76} lines={['Fit a censored line', 'The line and spread that', 'make the 23 most likely']} />
      <Box x={254} y={150} w={176} h={76} lines={['Apply the numbers', sum, `= ${value}`, 'σ gives the pass chance']} />
      <Arrow points={[[125, 226], [125, 262]]} />
      <Arrow points={[[342, 226], [342, 262]]} />

      <Box x={32} y={262} w={186} h={76} lines={['Three fixed numbers', `a = ${num(a, 3)}`, `b = ${num(b, 3)}`, `σ = ${num(sigma, 3)}`]} />
      <Box x={254} y={262} w={176} h={76} lines={[`Score: ${sample.score}`, sample.verdict, `Pass chance: ${sample.passChance}%`, sample.outlook]} />
      <Arrow points={[[218, 300], [236, 300], [236, 188], [254, 188]]} />
    </Chart>
  );
}
