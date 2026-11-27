import { SECTIONS, type ConceptPaper } from './types.ts';

/** Fewest words a paper needs before the model evaluates it (below this, models tend to invent content). */
export const MIN_WORDS = 80;
/** Fewest sections that must have text. */
export const MIN_SECTIONS = 2;

const countWords = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** Decides whether a paper has enough text to evaluate, with a reason the student can act on if not. */
export function checkQuality(paper: ConceptPaper): { ok: true } | { ok: false; reason: string } {
  const counts = SECTIONS.map((s) => countWords(paper[s.key]));
  const totalWords = counts.reduce((a, b) => a + b, 0);
  const writtenSections = counts.filter((n) => n > 0).length;

  if (writtenSections < MIN_SECTIONS) {
    return { ok: false, reason: `Write at least ${MIN_SECTIONS} sections before submitting (you have ${writtenSections}).` };
  }
  if (totalWords < MIN_WORDS) {
    return { ok: false, reason: `The paper needs at least ${MIN_WORDS} words before it can be evaluated (it has ${totalWords} words).` };
  }
  return { ok: true };
}
