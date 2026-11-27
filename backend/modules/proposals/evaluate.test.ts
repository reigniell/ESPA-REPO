import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUser } from '../auth/service.ts';
import type { LlmClient } from '../../shared/ollama.ts';
import { startTestApp } from '../../shared/testing.ts';

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');
const PAPER = { title: 'Fingernail biomarker detection', technical_description: `Most studies focus solely on categorizing nail diseases. ${words(80)}` };

function answer(score: number) {
  return JSON.stringify({
    weaknesses: [{ severity: 'major', description: 'Narrow gap', quote: 'focus solely on categorizing nail diseases' }],
    strengths: [{ description: 'Clear topic', quote: '' }],
    improvement_plan: ['Widen the literature review.'],
    score,
  });
}

/** A fake LLM that gives each scoring request the next score in `scores`. */
function scoringLlm(scores: number[]): LlmClient {
  return async () => answer(scores.shift() ?? 50);
}

async function setup(t: Parameters<typeof startTestApp>[0], llm: LlmClient) {
  const app = startTestApp(t, llm);
  createUser(app.db, { name: 'Prof', email: 'prof@x.com', password: 'password123', role: 'faculty', program: null });
  const ana = app.client();
  const ben = app.client();
  const faculty = app.client();
  await ana.request('POST', '/api/auth/register', { name: 'Ana', email: 'ana@x.com', password: 'password123', program: 'BSCS' });
  await ben.request('POST', '/api/auth/register', { name: 'Ben', email: 'ben@x.com', password: 'password123', program: 'BSIT' });
  await faculty.request('POST', '/api/auth/login', { email: 'prof@x.com', password: 'password123' });
  const { id } = (await ana.request('POST', '/api/proposals', { sections: PAPER })).body.proposal;
  const [prof] = (await ana.request('GET', '/api/proposals/faculty')).body.faculty;
  await ana.request('PUT', `/api/proposals/${id}/reviewers`, { facultyIds: [prof.id] });
  return { ana, ben, faculty, id };
}

test('evaluating a proposal stores the result and returns it', async (t) => {
  const { ana, id } = await setup(t, scoringLlm([80]));

  const res = await ana.request('POST', `/api/proposals/${id}/evaluate`);

  assert.equal(res.status, 201);
  // Shown calibrated (SPEC "Calibrated score"): 1.53 × 80 − 25.2 ≈ 97; Qwen's own score is kept as rawScore.
  assert.equal(res.body.evaluation.finalScore, 97);
  assert.equal(res.body.evaluation.verdict, 'Approved');
  assert.equal(res.body.evaluation.outlook, 'Likely to pass');
  assert.equal(res.body.evaluation.passChance, 98);
  assert.equal(res.body.evaluation.rawScore, 80);
  assert.equal(res.body.evaluation.rawVerdict, 'Approved with Revisions');
  assert.equal(res.body.evaluation.sections.title, PAPER.title, 'stores a snapshot of the paper that was evaluated');
  assert.equal(res.body.evaluation.model, 'test-model');
});

test('each evaluation is kept; the proposal shows them newest first, and the list shows the latest verdict', async (t) => {
  const { ana, faculty, id } = await setup(t, scoringLlm([70, 90]));
  await ana.request('POST', `/api/proposals/${id}/evaluate`);
  await ana.request('POST', `/api/proposals/${id}/evaluate`);

  const detail = (await ana.request('GET', `/api/proposals/${id}`)).body;
  // Calibrated: raw 90 → 100 (capped), raw 70 → 82.
  assert.deepEqual(detail.evaluations.map((e: any) => [e.rawScore, e.finalScore]), [[90, 100], [70, 82]]);

  const [summary] = (await faculty.request('GET', '/api/proposals')).body.proposals;
  assert.equal(summary.latestScore, 100);
  assert.equal(summary.latestVerdict, 'Approved');
  assert.equal(summary.latestOutlook, 'Likely to pass');
});

test('while an evaluation runs, the proposal says so and a second request is refused; afterwards it can run again', async (t) => {
  let finish!: () => void;
  const gate = new Promise<void>((resolve) => { finish = resolve; });
  // Holds every model call until the test calls finish(), like a slow CPU.
  const slow: LlmClient = async () => { await gate; return answer(80); };
  const { ana, id } = await setup(t, slow);

  const first = ana.request('POST', `/api/proposals/${id}/evaluate`);
  await new Promise((r) => setTimeout(r, 50));

  assert.equal((await ana.request('GET', `/api/proposals/${id}`)).body.evaluatingSeconds, 0);
  assert.equal((await ana.request('POST', `/api/proposals/${id}/evaluate`)).status, 409);

  finish();
  assert.equal((await first).status, 201);
  assert.equal((await ana.request('GET', `/api/proposals/${id}`)).body.evaluatingSeconds, null);
  assert.equal((await ana.request('POST', `/api/proposals/${id}/evaluate`)).status, 201);
});

test('the owner can cancel a running evaluation: the model call is aborted and nothing is saved', async (t) => {
  let aborted = false;
  // Waits until its request is aborted, like a model call stopped mid-generation.
  const hanging: LlmClient = ({ signal }) => new Promise((_, reject) => {
    signal?.addEventListener('abort', () => { aborted = true; reject(signal.reason); });
  });
  const { ana, ben, faculty, id } = await setup(t, hanging);

  const run = ana.request('POST', `/api/proposals/${id}/evaluate`);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal((await ben.request('DELETE', `/api/proposals/${id}/evaluate`)).status, 404);
  assert.equal((await faculty.request('DELETE', `/api/proposals/${id}/evaluate`)).status, 403);

  assert.equal((await ana.request('DELETE', `/api/proposals/${id}/evaluate`)).status, 204);

  const res = await run;
  assert.equal(res.status, 409);
  assert.match(res.body.error, /cancelled/);
  assert.equal(aborted, true);
  const detail = (await ana.request('GET', `/api/proposals/${id}`)).body;
  assert.equal(detail.evaluatingSeconds, null);
  assert.deepEqual(detail.evaluations, []);
  assert.equal((await ana.request('DELETE', `/api/proposals/${id}/evaluate`)).status, 409, 'nothing left to cancel');
});

test('a failed evaluation does not leave the proposal marked as running', async (t) => {
  const { ana, id } = await setup(t, async () => { throw new Error('Ollama is not running'); });

  assert.notEqual((await ana.request('POST', `/api/proposals/${id}/evaluate`)).status, 201);

  assert.equal((await ana.request('GET', `/api/proposals/${id}`)).body.evaluatingSeconds, null);
});

test('faculty can read the evaluations but only the owner can request one', async (t) => {
  const { ana, ben, faculty, id } = await setup(t, scoringLlm([80]));
  await ana.request('POST', `/api/proposals/${id}/evaluate`);

  assert.equal((await faculty.request('GET', `/api/proposals/${id}`)).body.evaluations.length, 1);
  assert.equal((await faculty.request('POST', `/api/proposals/${id}/evaluate`)).status, 403);
  assert.equal((await ben.request('POST', `/api/proposals/${id}/evaluate`)).status, 404);
});

test('a paper that is too short gets 422 with the reason, and nothing is stored', async (t) => {
  const { ana } = await setup(t, scoringLlm([80]));
  const { id } = (await ana.request('POST', '/api/proposals', { sections: { title: 'Short', problem: 'Too short.' } })).body.proposal;

  const res = await ana.request('POST', `/api/proposals/${id}/evaluate`);

  assert.equal(res.status, 422);
  assert.match(res.body.error, /words/);
  assert.equal((await ana.request('GET', `/api/proposals/${id}`)).body.evaluations.length, 0);
});
