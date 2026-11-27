import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS, type ConceptPaper } from '../evaluation/types.ts';
import { buildChatMessages, buildSystemPrompt, HISTORY_MESSAGES, trimHistory, type ChatContext } from './prompt.ts';
import type { StoredChatMessage } from './types.ts';

const NO_CONTEXT: ChatContext = { program: 'BSCS', paper: null, latestEvaluation: null, similarTitles: [], relatedResearch: [] };

const message = (i: number, content = `message ${i}`): StoredChatMessage => ({
  id: i, role: i % 2 ? 'user' : 'assistant', persona: i % 2 ? null : 'adviser', content, createdAt: '',
});

test('each persona gets its own role and focus for the student\'s program', () => {
  assert.match(buildSystemPrompt('systems_expert', NO_CONTEXT), /ML\/Systems Expert[\s\S]*F1/);
  assert.match(buildSystemPrompt('systems_expert', { ...NO_CONTEXT, program: 'BSIT' }), /Systems Architect[\s\S]*database design/);
  assert.match(buildSystemPrompt('editor', { ...NO_CONTEXT, program: 'MIT' }), /Academic Editor[\s\S]*APA 7th/);
  assert.match(buildSystemPrompt('adviser', NO_CONTEXT), /Research Adviser[\s\S]*novelty/);
});

test('every persona gets the shared rules: no invented sources, no ghostwriting, short replies', () => {
  for (const persona of ['adviser', 'systems_expert', 'editor'] as const) {
    const prompt = buildSystemPrompt(persona, NO_CONTEXT);
    assert.match(prompt, /Never invent citations/);
    assert.match(prompt, /Do not write the proposal/);
    assert.match(prompt, /150 words/);
  }
});

test('without a paper the prompt says the student is brainstorming; with one it includes the sections', () => {
  assert.match(buildSystemPrompt('adviser', NO_CONTEXT), /brainstorming from an idea/);

  const paper = Object.fromEntries(SECTIONS.map((s) => [s.key, ''])) as ConceptPaper;
  paper.problem = 'Most studies only classify nail disorders.';
  const prompt = buildSystemPrompt('adviser', { ...NO_CONTEXT, paper });
  assert.match(prompt, /## Statement of the Problem\nMost studies only classify nail disorders\./);
  assert.match(prompt, /## How do you intend to solve the problem\?\n\(not written yet\)/);
});

test('similar titles and related past research, with a shortened abstract, are given as context', () => {
  const prompt = buildSystemPrompt('adviser', {
    ...NO_CONTEXT,
    similarTitles: [{ code: 'TH1', title: 'Rice Leaf Disease Detection', program: 'BSCS', year: 2021, similarityPercent: 60 }],
    relatedResearch: [{ code: 'TH2', title: 'Crop Disease AI', abstract: `Slow diagnosis. ${'x'.repeat(2000)}`, program: 'BSCS', year: 2019, similarityPercent: 20 }],
  });
  assert.match(prompt, /"Rice Leaf Disease Detection" \(past CCS research, 2021, 60% similar\)/);
  assert.match(prompt, /"Crop Disease AI" \(2019\): Slow diagnosis\. x+…/);
  assert.ok(!prompt.includes('x'.repeat(1000)), 'long abstracts are shortened');
});

test(`history keeps only the last ${HISTORY_MESSAGES} messages, oldest first`, () => {
  const history = Array.from({ length: 15 }, (_, i) => message(i + 1));
  const kept = trimHistory(history);
  assert.equal(kept.length, HISTORY_MESSAGES);
  assert.equal(kept[0].id, 6);
  assert.equal(kept.at(-1)!.id, 15);
});

test('history also stops at a length limit, but always keeps the newest message', () => {
  const long = 'x'.repeat(5_000);
  assert.deepEqual(trimHistory([message(1, long), message(2, long), message(3, long)]).map((m) => m.id), [3]);
  assert.deepEqual(trimHistory([message(1, 'x'.repeat(20_000))]).map((m) => m.id), [1]);
});

test('the conversation is the system prompt followed by the history', () => {
  const messages = buildChatMessages('editor', NO_CONTEXT, [message(1, 'Is my title clear?')]);
  assert.equal(messages[0].role, 'system');
  assert.deepEqual(messages[1], { role: 'user', content: 'Is my title clear?' });
});
