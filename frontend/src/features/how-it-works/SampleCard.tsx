import { ArrowRight, CircleCheck, FileText } from 'lucide-react';
import { calibrate } from '../../../../backend/modules/evaluation/calibration.ts';
import { SECTIONS } from '../../../../backend/modules/evaluation/types.ts';
import { Badge } from '../../components/ui/Badge.tsx';
import { Panel } from '../../components/ui/Panel.tsx';
import { OutlookText } from '../evaluation/OutlookText.tsx';
import { RatingLine } from './RatingLine.tsx';
import { VerdictBadge } from '../evaluation/VerdictBadge.tsx';

// Everything about this paper is made up (SPEC "How it works page"): no real student paper or past study.
/** The AI's raw score for the sample paper; one of the few values it actually gives. */
export const SAMPLE_RAW_SCORE = 68;
const SAMPLE_TITLE = 'QueueLess: An Online Appointment and Queue System for a Municipal Health Office';
const SAMPLE_PAST_STUDY = 'An SMS Queue Notifier for a Barangay Clinic';
const SAMPLE_SIMILARITY = 22;

function Check({ children }: { children: string }) {
  return (
    <li className="flex items-center gap-2">
      <CircleCheck size={16} className="shrink-0 text-brand" aria-hidden /> {children}
    </li>
  );
}

/** What the sample paper looks like after step `step` (0 Check, 1 Compare, 2 Read, 3 Score); `active` while it's on screen. */
function StepState({ step, active }: { step: number; active: boolean }) {
  if (step === 0) {
    return (
      <ul className="space-y-2 text-sm text-gray-700">
        <Check>486 words (at least 80 needed)</Check>
        <Check>{`${SECTIONS.length} of ${SECTIONS.length} sections filled`}</Check>
        <li className="pt-1 font-bold text-brand">Complete: on to the next step.</li>
      </ul>
    );
  }
  if (step === 1) {
    return (
      <div className="space-y-2 text-sm text-gray-700">
        <p className="text-xs font-bold uppercase tracking-widest text-gray-500">Closest past study</p>
        <p className="italic">“{SAMPLE_PAST_STUDY}”</p>
        <p><span className="text-2xl font-black text-brand">{SAMPLE_SIMILARITY}%</span> similar title. A warning starts at 40%.</p>
        <p className="font-bold text-brand">Not the same idea: no warning.</p>
      </div>
    );
  }
  if (step === 2) {
    return (
      <div className="space-y-2 text-sm text-gray-700">
        <p className="flex items-center gap-2 font-bold">
          <Badge tone="warning">Major</Badge> Weakness
        </p>
        <p>It doesn’t say how patients without a smartphone will get a queue number.</p>
        <blockquote className="border-l-4 border-yellow-300 pl-3 text-gray-600">
          “…<mark className="bg-yellow-100 px-0.5 text-gray-800">all patients will book their visit through the mobile app</mark>…”
        </blockquote>
        <p className="text-xs text-gray-500">Quoted from the paper, so you can find it.</p>
      </div>
    );
  }
  const shown = calibrate(SAMPLE_RAW_SCORE);
  return (
    <div className="space-y-3 text-sm text-gray-700">
      <p className="flex items-end gap-3">
        <span className="text-center"><span className="block text-xs text-gray-500">The AI’s score</span><span className="text-2xl font-black text-gray-400">{SAMPLE_RAW_SCORE}</span></span>
        <ArrowRight size={20} className="mb-1.5 text-gray-400" aria-label="adjusted to" />
        <span className="text-center"><span className="block text-xs text-gray-500">Adjusted</span><span className="text-4xl font-black text-brand">{shown.score}</span></span>
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <VerdictBadge verdict={shown.verdict} />
        <OutlookText outlook={shown.outlook} className="text-sm" />
      </div>
      <RatingLine raw={SAMPLE_RAW_SCORE} adjusted={shown.score} play={active} />
    </div>
  );
}

/** The made-up sample paper as it stands after a given step of the story; `active` while that step is on screen. */
export function SampleCard({ step, active }: { step: number; active: boolean }) {
  return (
    <Panel className="space-y-4">
      <div>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gray-500">
          <FileText size={14} aria-hidden /> Sample paper (made up) · BSIT
        </p>
        <p className="mt-2 font-serif text-lg font-bold leading-snug text-gray-900">{SAMPLE_TITLE}</p>
      </div>
      {/* A fresh key per step replays the fade-in; motion-safe skips it for reduced motion. */}
      <div key={step} className="border-t border-gray-200 pt-4 motion-safe:animate-fade-in">
        <StepState step={step} active={active} />
      </div>
    </Panel>
  );
}
