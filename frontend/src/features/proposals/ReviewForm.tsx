import { useState, type FormEvent } from 'react';
import { VERDICT_BANDS, type Verdict } from '../../../../backend/modules/evaluation/types.ts';
import type { Review } from '../../../../backend/modules/proposals/types.ts';
import { addReview } from '../../api/proposals.ts';
import { Button } from '../../components/ui/Button.tsx';
import { ErrorMessage } from '../../components/ui/ErrorMessage.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { Panel } from '../../components/ui/Panel.tsx';

const VERDICTS = VERDICT_BANDS.map((b) => b.verdict);

/** The band a score falls in, used to suggest a verdict. */
function bandFor(score: number): Verdict {
  return VERDICT_BANDS.find((b) => score >= b.minScore)!.verdict;
}

/** A faculty member's score, verdict and comments for a proposal, as on the Rating Sheet. */
export function ReviewForm({ proposalId, onSaved }: { proposalId: number; onSaved: (review: Review) => void }) {
  const [score, setScore] = useState('');
  const [verdict, setVerdict] = useState<Verdict | ''>('');
  const [verdictChosen, setVerdictChosen] = useState(false);
  const [comments, setComments] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function changeScore(value: string) {
    setScore(value);
    const n = Number(value);
    // Suggest the matching band until the reviewer picks a verdict themselves.
    if (!verdictChosen && value !== '' && Number.isInteger(n) && n >= 0 && n <= 100) setVerdict(bandFor(n));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!verdict) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await addReview(proposalId, { finalScore: Number(score), verdict, comments }));
      setScore('');
      setVerdict('');
      setVerdictChosen(false);
      setComments('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel>
      <form onSubmit={submit}>
        <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-brand">Your review</h2>
        <TextField label="Final score" type="number" min={0} max={100} step={1} required value={score} onChange={(e) => changeScore(e.target.value)} />
        <SelectField
          label="Verdict"
          options={VERDICTS}
          required
          value={verdict}
          onChange={(e) => { setVerdict(e.target.value as Verdict | ''); setVerdictChosen(true); }}
          hint="Suggested from the score; change it if your decision differs."
        />
        <TextAreaField label="Comments and recommendations" value={comments} onChange={(e) => setComments(e.target.value)} />
        <ErrorMessage message={error} />
        <Button type="submit" disabled={saving} className="mt-2 w-full">{saving ? 'Saving…' : 'Submit review'}</Button>
      </form>
    </Panel>
  );
}
