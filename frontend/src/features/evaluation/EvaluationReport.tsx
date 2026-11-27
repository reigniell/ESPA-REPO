import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ListChecks, XCircle } from 'lucide-react';
import { VERDICT_BANDS, type Finding, type Verdict, type Warning, type Weakness } from '../../../../backend/modules/evaluation/types.ts';
import type { StoredEvaluation } from '../../../../backend/modules/proposals/types.ts';
import { Badge } from '../../components/ui/Badge.tsx';
import { cx } from '../../components/ui/classes.ts';
import { Panel } from '../../components/ui/Panel.tsx';
import { Link } from '../../router.tsx';
import { formatDate } from '../proposals/text.ts';
import { OutlookText } from './OutlookText.tsx';
import { VerdictBadge } from './VerdictBadge.tsx';

const SEVERITY_TONE = { critical: 'danger', major: 'warning', minor: 'neutral' } as const;
// Same colours as VerdictBadge; the number uses a darker yellow so it stays readable.
const RING_TONE: Record<Verdict, { ring: string; text: string }> = {
  Approved: { ring: 'stroke-brand', text: 'text-brand' },
  'Approved with Revisions': { ring: 'stroke-yellow-500', text: 'text-yellow-700' },
  Disapproved: { ring: 'stroke-red-700', text: 'text-red-700' },
};
const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** The score as a ring filled to score/100, coloured by verdict, with the number inside. */
function ScoreRing({ score, verdict }: { score: number; verdict: Verdict }) {
  const tone = RING_TONE[verdict];
  return (
    <div className="relative mx-auto h-36 w-36 shrink-0" role="img" aria-label={`Calibrated score ${score} out of 100`}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="10" className="stroke-gray-200" />
        <circle
          cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE} strokeDashoffset={CIRCUMFERENCE * (1 - score / 100)}
          className={cx(tone.ring, 'transition-[stroke-dashoffset] duration-700')}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
        <span className={cx('text-4xl font-black', tone.text)}>{score}</span>
        <span className="text-[10px] uppercase tracking-widest text-gray-500">out of 100</span>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h3 className="mb-4 text-sm font-bold uppercase tracking-widest text-brand">{children}</h3>;
}

/** The model's evidence, shown as a quote only when it was found word for word in the paper. */
function Evidence({ finding }: { finding: Finding }) {
  if (!finding.evidenceFound) return null;
  return <blockquote className="mt-2 border-l-4 border-gray-200 pl-3 font-serif text-sm italic text-gray-600">“{finding.evidence}”</blockquote>;
}

function WarningItem({ warning }: { warning: Warning }) {
  if (warning.kind === 'similar-title') {
    return (
      <li>
        <span className="font-bold">{warning.similarityPercent}% similar title</span> to past CCS research:{' '}
        <span className="italic">“{warning.title}”</span> <span className="text-gray-500">({[warning.program, warning.year].filter(Boolean).join(', ')})</span>
      </li>
    );
  }
  if (warning.kind === 'research-overlap') {
    return (
      <li>
        <span className="font-bold">Possible duplicate ({warning.severity})</span> of past CCS research <span className="italic">“{warning.title}”</span>{warning.year && ` (${warning.year})`}: {warning.reason}
      </li>
    );
  }
  return <li className="text-gray-600">{warning.reason}</li>;
}

/** ESPA's full evaluation of one version of a concept paper. Used by students and faculty. */
export function EvaluationReport({ evaluation }: { evaluation: StoredEvaluation }) {
  const band = VERDICT_BANDS.find((b) => b.verdict === evaluation.verdict)!;
  const [showRaw, setShowRaw] = useState(false);

  return (
    <div className="space-y-6">
      <Panel className="flex flex-col gap-6 md:flex-row md:items-center">
        <ScoreRing score={evaluation.finalScore} verdict={evaluation.verdict} />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <VerdictBadge verdict={evaluation.verdict} />
            <OutlookText outlook={evaluation.outlook} className="text-sm" />
          </div>
          <p className="text-sm text-gray-700">{band.meaning}</p>
          <p className="flex items-start gap-2 text-xs text-gray-500">
            <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
            Calibrated using past panel results. Use it as a guide to whether the panel is likely to pass the paper; the exact number is approximate. Evaluated {formatDate(evaluation.createdAt)} by {evaluation.model}.
          </p>
          <Link to="/how-it-works#score" className="block text-xs font-bold text-brand underline underline-offset-2 hover:text-brand-dark">
            How was this decided?
          </Link>
          {/* Qwen's own score and the calibration's pass chance: kept for anyone who asks, hidden by default (SPEC "Calibrated score"). */}
          <button
            type="button"
            onClick={() => setShowRaw((shown) => !shown)}
            aria-expanded={showRaw}
            aria-controls={`raw-score-${evaluation.id}`}
            className="text-xs font-bold text-brand underline underline-offset-2 hover:text-brand-dark"
          >
            {showRaw ? "Hide the AI's raw score and pass chance" : "Show the AI's raw score and pass chance"}
          </button>
          <p id={`raw-score-${evaluation.id}`} hidden={!showRaw} className="text-xs text-gray-600">
            The AI's raw score, before calibration: <span className="font-bold">{evaluation.rawScore}</span> ({evaluation.rawVerdict}).
            {' '}Estimated chance the panel passes it: <span className="font-bold">{evaluation.passChance}%</span>
          </p>
        </div>
      </Panel>

      {evaluation.warnings.length > 0 && (
        <Panel className="border-yellow-300 bg-yellow-50">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-yellow-800">
            <AlertTriangle size={16} aria-hidden /> Possible duplicates
          </h3>
          <ul className="list-disc space-y-2 pl-5 text-sm text-gray-800">
            {evaluation.warnings.map((w, i) => <WarningItem key={i} warning={w} />)}
          </ul>
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel>
          <SectionTitle>Weaknesses</SectionTitle>
          <ul className="space-y-4">
            {evaluation.weaknesses.map((w: Weakness, i) => (
              <li key={i} className="flex gap-3">
                <XCircle size={18} className="mt-0.5 shrink-0 text-red-700" aria-hidden />
                <div className="min-w-0">
                  <Badge tone={SEVERITY_TONE[w.severity]}>{w.severity}</Badge>
                  <p className="mt-1 text-sm text-gray-800">{w.point}</p>
                  <Evidence finding={w} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel>
          <SectionTitle>Strengths</SectionTitle>
          <ul className="space-y-4">
            {evaluation.strengths.map((s, i) => (
              <li key={i} className="flex gap-3">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                <div className="min-w-0">
                  <p className="text-sm text-gray-800">{s.point}</p>
                  <Evidence finding={s} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel>
        <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-brand">
          <ListChecks size={16} aria-hidden /> Improvement plan
        </h3>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-gray-800">
          {evaluation.improvementPlan.map((step, i) => <li key={i}>{step}</li>)}
        </ol>
      </Panel>
    </div>
  );
}
