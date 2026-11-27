import { SECTIONS, VERDICT_BANDS, type ConceptPaper, type Finding, type ModelEvaluation, type Severity, type Weakness } from './types.ts';

const SEVERITIES: readonly Severity[] = ['minor', 'major', 'critical'];

// Field names spell out what goes in them: with "point" and "evidence", the model once put the
// severity in "point" and its description in "evidence".
const strength = {
  type: 'object',
  properties: { description: { type: 'string' }, quote: { type: 'string' } },
  required: ['description', 'quote'],
};
const weakness = {
  type: 'object',
  properties: { severity: { type: 'string', enum: SEVERITIES }, description: { type: 'string' }, quote: { type: 'string' } },
  required: ['severity', 'description', 'quote'],
};

/**
 * The JSON shape the model must return, sent to Ollama as `format`.
 * Weaknesses come first and the score last, so the model critiques before it scores.
 */
export const EVALUATION_SCHEMA = {
  type: 'object',
  properties: {
    weaknesses: { type: 'array', items: weakness },
    strengths: { type: 'array', items: strength },
    improvement_plan: { type: 'array', items: { type: 'string' } },
    score: { type: 'integer', minimum: 0, maximum: 100 },
  },
  required: ['weaknesses', 'strengths', 'improvement_plan', 'score'],
};

/**
 * The fine-tuned comparison's schema (SPEC "Fine-tuned Qwen comparison"): V0's, with the verdict just before the score,
 * as the fine-tuned model was trained to answer. Used only by the evaluation script's --verdict-field; the app sends V0's.
 */
export const VERDICT_FIELD_SCHEMA = {
  type: 'object',
  properties: {
    weaknesses: EVALUATION_SCHEMA.properties.weaknesses,
    strengths: EVALUATION_SCHEMA.properties.strengths,
    improvement_plan: EVALUATION_SCHEMA.properties.improvement_plan,
    verdict: { type: 'string', enum: VERDICT_BANDS.map((b) => b.verdict) },
    score: EVALUATION_SCHEMA.properties.score,
  },
  required: ['weaknesses', 'strengths', 'improvement_plan', 'verdict', 'score'],
};

/** Lowercases, collapses whitespace and drops quote marks, so a quote matches despite formatting differences. */
function normalize(text: string): string {
  return text.toLowerCase().replace(/["“”'‘’]/g, '').replace(/\s+/g, ' ').trim();
}

/** Takes the JSON object out of a response that may be wrapped in prose or a code fence. */
function extractJson(raw: string): unknown {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end < start) throw new Error('the response contains no JSON object');
  return JSON.parse(raw.slice(start, end + 1));
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/**
 * Checks the model's raw response and turns it into a `ModelEvaluation`.
 * Each evidence quote is looked up in the paper; quotes that aren't there are marked `evidenceFound: false`.
 */
export function parseEvaluation(raw: string, paper: ConceptPaper): { ok: true; evaluation: ModelEvaluation } | { ok: false; reason: string } {
  let data: any;
  try {
    data = extractJson(raw);
  } catch (e) {
    return { ok: false, reason: `Not valid JSON: ${(e as Error).message}` };
  }

  if (!Number.isInteger(data?.score) || data.score < 0 || data.score > 100) {
    return { ok: false, reason: 'score must be a whole number from 0 to 100' };
  }
  for (const list of ['strengths', 'weaknesses'] as const) {
    if (!Array.isArray(data[list]) || !data[list].every((f: any) => isText(f?.description) && typeof f?.quote === 'string')) {
      return { ok: false, reason: `${list} must be a list of { description, quote }` };
    }
    if (data[list].some((f: any) => SEVERITIES.includes(f.description.trim().toLowerCase()))) {
      return { ok: false, reason: `a ${list.slice(0, -1)} description is only a severity word` };
    }
  }
  if (!data.weaknesses.every((w: any) => SEVERITIES.includes(w.severity))) {
    return { ok: false, reason: `every weakness needs a severity: ${SEVERITIES.join(', ')}` };
  }
  if (!Array.isArray(data.improvement_plan) || data.improvement_plan.length === 0 || !data.improvement_plan.every(isText)) {
    return { ok: false, reason: 'improvement_plan must be a non-empty list of steps' };
  }

  const paperText = normalize(SECTIONS.map((s) => paper[s.key]).join(' '));
  const check = (f: { description: string; quote: string }): Finding => {
    const quote = normalize(f.quote);
    return { point: f.description.trim(), evidence: f.quote.trim(), evidenceFound: quote !== '' && paperText.includes(quote) };
  };

  return {
    ok: true,
    evaluation: {
      score: data.score,
      strengths: data.strengths.map(check),
      weaknesses: data.weaknesses.map((w: any): Weakness => ({ ...check(w), severity: w.severity })),
      improvementPlan: data.improvement_plan.map((step: string) => step.trim()),
    },
  };
}
