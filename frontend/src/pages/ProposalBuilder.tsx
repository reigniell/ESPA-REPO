import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, ChevronLeft, ClipboardCheck, MessagesSquare, Save, Sparkles, X } from 'lucide-react';
import { MAX_TITLE_LENGTH, SECTIONS, type ConceptPaper, type SectionKey } from '../../../backend/modules/evaluation/types.ts';
import type { Review, Reviewer, StoredEvaluation } from '../../../backend/modules/proposals/types.ts';
import { openChat } from '../api/chat.ts';
import { ApiError } from '../api/client.ts';
import { cancelEvaluation, createProposal, evaluateProposal, getProposal, updateProposal } from '../api/proposals.ts';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { Button } from '../components/ui/Button.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { Panel } from '../components/ui/Panel.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { OutlookText } from '../features/evaluation/OutlookText.tsx';
import { VerdictBadge } from '../features/evaluation/VerdictBadge.tsx';
import { ReviewerPicker } from '../features/proposals/ReviewerPicker.tsx';
import { SectionNav } from '../features/proposals/SectionNav.tsx';
import { TitleCheck } from '../features/similarity/TitleCheck.tsx';
import { countWords } from '../features/proposals/text.ts';
import { navigate } from '../router.tsx';

/** How often to check on an evaluation started before the page was opened. */
const POLL_MS = 5_000;
/** The title's character counter appears from here; only the longest real titles (203) reach it. */
const TITLE_COUNTER_FROM = 200;
const EMPTY_PAPER = Object.fromEntries(SECTIONS.map((s) => [s.key, ''])) as ConceptPaper;

/** Writes a concept paper section by section. Without an `id` it starts a new proposal. */
export function ProposalBuilder({ id }: { id?: number }) {
  const [paper, setPaper] = useState<ConceptPaper | null>(id ? null : EMPTY_PAPER);
  const [reviewers, setReviewers] = useState<Reviewer[]>([]);
  // The latest ESPA evaluation and faculty review, for the results banner.
  const [results, setResults] = useState<{ evaluation?: StoredEvaluation; review?: Review }>({});
  const [active, setActive] = useState<SectionKey>('title');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  // An evaluation started earlier (the student left the page and came back) that is still running on the server.
  const [resumed, setResumed] = useState(false);
  const busy = evaluating || resumed;
  // When the running evaluation started (Date.now() time), for the timer.
  const [startedAt, setStartedAt] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  // Shown in grey: things the student did on purpose, like cancelling.
  const [notice, setNotice] = useState<string | null>(null);
  // Set when the student cancels, so this page's own evaluation request doesn't then report the cancel as an error.
  const cancelled = useRef(false);

  useEffect(() => {
    if (id) {
      getProposal(id).then(({ proposal, evaluations, reviews, evaluatingSeconds }) => {
        setReviewers(proposal.reviewers);
        setPaper(proposal.sections);
        setResults({ evaluation: evaluations[0], review: reviews[0] });
        setResumed(evaluatingSeconds !== null);
        if (evaluatingSeconds !== null) setStartedAt(Date.now() - evaluatingSeconds * 1000);
      }, (e: Error) => setError(e.message));
    }
  }, [id]);

  // While a resumed evaluation runs, check every 5 seconds. When it ends, open the results only if a new evaluation
  // was saved; "not running" with nothing new means it failed. Not while this page's own request is waiting: that
  // request opens the results (or shows the error) itself.
  const latestEvaluationId = results.evaluation?.id;
  useEffect(() => {
    if (!id || !resumed || evaluating) return;
    const stop = (message: string) => { setResumed(false); setError(message); };
    const timer = setInterval(() => {
      getProposal(id).then(({ evaluatingSeconds, evaluations }) => {
        if (evaluatingSeconds !== null) return;
        if (evaluations[0] && evaluations[0].id !== latestEvaluationId) navigate(`/student/proposals/${id}/evaluation`);
        else stop("The evaluation didn't finish. Please try again.");
      }, (e: Error) => {
        // Logged out or the paper is gone: retrying won't help. Anything else (server restarting) waits for the next check.
        if (e instanceof ApiError && (e.status === 401 || e.status === 404)) stop(e.message);
      });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [id, resumed, evaluating, latestEvaluationId]);

  // Warn before closing the tab with unsaved text.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [dirty]);

  /**
   * Saves the paper and returns its id. A new paper is created first and the address changes from "new" to its id,
   * so going back from the results or the chat returns to the saved paper, not an empty form.
   */
  async function save(): Promise<number | undefined> {
    if (!paper) return;
    setSaving(true);
    setError(null);
    try {
      let savedId = id;
      if (id) {
        await updateProposal(id, paper);
      } else {
        savedId = (await createProposal(paper)).id;
        navigate(`/student/proposals/${savedId}`, { replace: true });
      }
      setDirty(false);
      return savedId;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function evaluate() {
    const savedId = dirty || !id ? await save() : id;
    if (!savedId) return;
    setEvaluating(true);
    setStartedAt(Date.now());
    setError(null);
    setNotice(null);
    cancelled.current = false;
    try {
      await evaluateProposal(savedId);
      navigate(`/student/proposals/${savedId}/evaluation`);
    } catch (e) {
      if (!cancelled.current) setError((e as Error).message);
      setEvaluating(false);
      setResumed(false);
    }
  }

  /** Saves the paper (the chat reads the saved version), then opens this proposal's chat. */
  async function discussPaper() {
    const savedId = dirty || !id ? await save() : id;
    if (!savedId) return;
    try {
      navigate(`/student/chat/${(await openChat(savedId)).id}`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  /** Stops the running evaluation. If this page started it, its request then ends quietly (see `cancelled`). */
  async function cancel() {
    if (!id) return;
    try {
      cancelled.current = true;
      await cancelEvaluation(id);
      setResumed(false);
      setNotice('The evaluation was cancelled. Nothing was saved.');
    } catch (e) {
      cancelled.current = false;
      setError((e as Error).message);
    }
  }

  if (!paper) return error ? <ErrorMessage message={error} /> : <Spinner />;

  const section = SECTIONS.find((s) => s.key === active)!;
  const totalWords = SECTIONS.reduce((sum, s) => sum + countWords(paper[s.key]), 0);

  return (
    <>
      <PageHeader
        title={paper.title.trim() || 'New proposal'}
        actions={
          <>
            <span className="text-xs uppercase tracking-widest text-gray-500">{dirty ? 'Unsaved changes' : 'Saved'}</span>
            <Button variant="secondary" onClick={() => navigate('/student')}>
              <ChevronLeft size={16} aria-hidden /> Back
            </Button>
            <Button variant="secondary" onClick={save} disabled={saving || busy || !dirty}>
              <Save size={16} aria-hidden /> {saving ? 'Saving…' : 'Save'}
            </Button>
            <Button variant="secondary" onClick={discussPaper} disabled={saving || busy}>
              <MessagesSquare size={16} aria-hidden /> Discuss with AI
            </Button>
            <Button onClick={evaluate} disabled={saving || busy}>
              <Sparkles size={16} aria-hidden /> Evaluate
            </Button>
          </>
        }
      />
      <ErrorMessage message={error} />
      {notice && <p role="status" className="mt-4 border border-gray-200 bg-white px-4 py-3 text-sm text-gray-600">{notice}</p>}
      {busy && (
        <Panel className="mt-4 flex flex-col gap-4 border-brand sm:flex-row sm:items-center sm:justify-between">
          <Spinner timed since={startedAt} label="ESPA is evaluating your concept paper. This can take a few minutes; you can leave this page and check the results later." />
          <Button variant="secondary" onClick={cancel} disabled={!id}>
            <X size={16} aria-hidden /> Cancel evaluation
          </Button>
        </Panel>
      )}
      {id && !busy && (results.evaluation || results.review) && (
        <Panel className="mt-4 flex flex-col gap-4 border-l-4 border-l-brand sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-2 text-sm">
            {results.review && (
              <p className="flex flex-wrap items-center gap-2 font-bold text-brand">
                <BadgeCheck size={16} aria-hidden /> <span className="min-w-0">Reviewed by {results.review.facultyName}: {results.review.finalScore}</span> <VerdictBadge verdict={results.review.verdict} />
              </p>
            )}
            {results.evaluation && (
              <p className="flex flex-wrap items-center gap-2 text-gray-700">
                <Sparkles size={16} aria-hidden /> ESPA estimate: <span className="font-bold text-brand">{results.evaluation.finalScore}</span> <VerdictBadge verdict={results.evaluation.verdict} /> <OutlookText outlook={results.evaluation.outlook} />
              </p>
            )}
          </div>
          <Button onClick={() => navigate(`/student/proposals/${id}/evaluation`)}>
            <ClipboardCheck size={16} aria-hidden /> View results and feedback
          </Button>
        </Panel>
      )}
      {/* Section list | editor | reviewers on the right, like GitHub's sidebar. Narrower screens put the reviewers under the section list. */}
      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_12rem]">
        <div>
          <SectionNav paper={paper} active={active} onSelect={setActive} />
          <p className="mt-3 text-xs uppercase tracking-widest text-gray-500">{totalWords} words in total</p>
        </div>
        <div>
          <label htmlFor="section-editor" className="mb-2 block text-sm font-bold text-brand">
            {section.label}
          </label>
          <textarea
            id="section-editor"
            value={paper[active]}
            onChange={(e) => {
              setPaper({ ...paper, [active]: e.target.value });
              setDirty(true);
            }}
            rows={active === 'title' || active === 'topic' ? 3 : 18}
            maxLength={active === 'title' ? MAX_TITLE_LENGTH : undefined}
            placeholder="Type or paste this box of your concept paper…"
            className="w-full border border-gray-200 bg-white p-4 font-serif sm:p-8 text-lg leading-relaxed outline-none focus:border-brand focus:ring-1 focus:ring-brand"
          />
          <p className="mt-2 text-right text-xs text-gray-500">{countWords(paper[active])} words</p>
          {/* Shown only near the limit; red at it. A title saved before the limit can be over it, and the save says why. */}
          <p aria-live="polite" className={`text-right text-xs ${paper.title.length >= MAX_TITLE_LENGTH ? 'font-bold text-red-800' : 'text-gray-500'}`}>
            {active === 'title' && paper.title.length >= TITLE_COUNTER_FROM &&
              `${paper.title.length} / ${MAX_TITLE_LENGTH}${paper.title.length >= MAX_TITLE_LENGTH ? ' · Character limit reached' : ''}`}
          </p>
          {active === 'title' && <TitleCheck title={paper.title} />}
        </div>
        <aside aria-label="Reviewers">
          <ReviewerPicker proposalId={id} assigned={reviewers} />
        </aside>
      </div>
    </>
  );
}
