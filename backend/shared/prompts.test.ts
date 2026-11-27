import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillPrompt, promptSection } from './prompts.ts';

test('prompt files are filled in, notes dropped, and broken edits fail loudly', () => {
  const text = fillPrompt('comparison', { paper_a: 'first {{paper_b}}', paper_b: 'second' });
  assert.ok(!text.includes('<!--') && text.startsWith('You are'));
  // A student's text containing braces is inserted as-is, never expanded.
  assert.match(text, /# Paper A\n\nfirst \{\{paper_b\}\}/);
  assert.throws(() => fillPrompt('comparison', { paper_a: 'x' }), /unknown placeholder \{\{paper_b\}\}/);
  assert.throws(() => fillPrompt('comparison', { paper_a: 'x', paper_b: 'y', title: 'z' }), /must contain \{\{title\}\}/);
  assert.match(promptSection('focus', 'evaluation BSCS'), /^algorithmic/);
  assert.throws(() => promptSection('focus', 'evaluation BSXX'), /no "## evaluation BSXX" section/);
});
