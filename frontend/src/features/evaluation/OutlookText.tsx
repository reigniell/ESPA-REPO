import { CircleAlert, CircleCheck, CircleHelp } from 'lucide-react';
import type { Outlook } from '../../../../backend/modules/evaluation/calibration.ts';
import { cx } from '../../components/ui/classes.ts';

// Same colours as the verdicts; an icon too, so the outlook isn't told by colour alone.
const STYLE = {
  'Likely to pass': { icon: CircleCheck, text: 'text-brand' },
  'Uncertain to pass': { icon: CircleHelp, text: 'text-yellow-700' },
  'Unlikely to pass': { icon: CircleAlert, text: 'text-red-700' },
} as const;

/** The calibrated outlook (SPEC "Calibrated score") as a line of text, so it reads as a note on the verdict tag, not a second tag. */
export function OutlookText({ outlook, className }: { outlook: Outlook; className?: string }) {
  const { icon: Icon, text } = STYLE[outlook];
  return (
    <span className={cx('inline-flex items-center gap-1 font-bold', text, className)}>
      <Icon size={14} className="shrink-0" aria-hidden /> {outlook}
    </span>
  );
}
