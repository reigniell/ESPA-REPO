import type { Verdict } from '../../../../backend/modules/evaluation/types.ts';
import { Badge } from '../../components/ui/Badge.tsx';

const TONE = { Approved: 'success', 'Approved with Revisions': 'warning', Disapproved: 'danger' } as const;

/** A verdict as a coloured tag. */
export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <Badge tone={TONE[verdict]}>{verdict}</Badge>;
}
