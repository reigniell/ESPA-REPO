// Builds the prompts from the editable text in prompts/ (see prompts/README.md); this file only fills in the data.
import type { Program } from '../auth/types.ts';
import type { RelatedResearch, SimilarTitle } from '../similarity/types.ts';
import { fillPrompt, promptSection } from '../../shared/prompts.ts';
import { SECTIONS, VERDICT_BANDS, type ConceptPaper, type RatedExample } from './types.ts';

function paperText(paper: ConceptPaper): string {
  return SECTIONS.map((s) => `## ${s.label}\n${paper[s.key].trim() || '(not written)'}`).join('\n\n');
}

/** JSON shape for the duplicate-idea check. */
export const RESEARCH_CHECK_SCHEMA = {
  type: 'object',
  properties: {
    overlaps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          code: { type: 'string' },
          severity: { type: 'string', enum: ['low', 'medium', 'high'] },
          reason: { type: 'string' },
        },
        required: ['code', 'severity', 'reason'],
      },
    },
  },
  required: ['overlaps'],
};

/** Step 3: asks whether the proposal is the same idea as any of the related past studies (prompts/duplicate-check.md). */
export function buildResearchCheckPrompt(paper: ConceptPaper, candidates: RelatedResearch[]): string {
  const studies = candidates
    .map((c) => `- code: ${c.code}\n  title: ${c.title}${c.year ? ` (${c.year})` : ''}\n  abstract: ${c.abstract || '(no abstract; judge from the title only)'}`)
    .join('\n');
  return fillPrompt('duplicate-check', {
    title: paper.title,
    problem: paper.problem || paper.technical_description || '(not written)',
    objectives: paper.objectives || '(not written)',
    studies,
  });
}

/** Papers the panel already rated, so the model matches the panel's scale (Yancey et al. 2023). */
function examplesText(examples: RatedExample[]): string {
  if (examples.length === 0) return '';
  const entries = examples.map((e, i) =>
    `## Rated paper ${i + 1}\nPanel result: ${e.outcome}\nPanel comments: ${e.comments || '(none written)'}\nTitle: ${e.title}\nStatement of the Problem: ${e.problem || '(not written)'}\nObjectives: ${e.objectives || '(not written)'}`);
  return `\n# Papers the panel has already rated
Use these to match the panel's scale: how high it scores papers it approves, and what it objects to. They are different papers, shortened: do not quote them or judge the new paper by their topics.

${entries.join('\n\n')}
`;
}

/** Step 4: the holistic scoring prompt (prompts/evaluation.md). `examples` are rated papers (empty in normal use). */
export function buildScoringPrompt(paper: ConceptPaper, program: Program, similarTitles: SimilarTitle[], examples: RatedExample[] = []): string {
  const bands = VERDICT_BANDS.map((b, i) => {
    const max = i === 0 ? 100 : VERDICT_BANDS[i - 1].minScore - 1;
    return `- ${b.minScore}-${max}: ${b.verdict}. ${b.meaning}`;
  }).join('\n');
  const duplicates = similarTitles.length
    ? `\nPossible duplicates found in past CCS theses and research (consider these for Novelty):\n${similarTitles.map((t) => `- "${t.title}" (${[t.program, t.year].filter(Boolean).join(', ')}), ${t.similarityPercent}% title similarity`).join('\n')}\n`
    : '';
  return fillPrompt('evaluation', {
    program,
    program_focus: promptSection('focus', `evaluation ${program}`),
    bands,
    duplicates,
    examples: examplesText(examples),
    paper: paperText(paper),
  });
}

/** JSON shape for the comparison pilot: the reasons first, then which paper is stronger. */
export const COMPARISON_SCHEMA = {
  type: 'object',
  properties: { reasons: { type: 'string' }, stronger: { type: 'string', enum: ['A', 'B'] } },
  required: ['reasons', 'stronger'],
};

/**
 * Comparison pilot (SPEC "Comparison pilot", prompts/comparison.md): which of two concept papers the panel would rate higher. Asked in both
 * orders, because small models favour one position (Zheng et al. 2023).
 */
export function buildComparisonPrompt(a: ConceptPaper, b: ConceptPaper): string {
  return fillPrompt('comparison', { paper_a: paperText(a), paper_b: paperText(b) });
}
