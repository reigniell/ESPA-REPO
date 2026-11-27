import type { Program } from '../auth/types.ts';
import type { StoredEvaluation } from '../proposals/types.ts';
import { SECTIONS, type ConceptPaper } from '../evaluation/types.ts';
import type { RelatedResearch, SimilarTitle } from '../similarity/types.ts';
import type { ChatMessage } from '../../shared/ollama.ts';
import { fillPrompt, promptSection } from '../../shared/prompts.ts';
import { PERSONAS, type PersonaId, type StoredChatMessage } from './types.ts';

const PROGRAM_NAME: Record<Program, string> = {
  BSCS: 'BS Computer Science',
  BSIT: 'BS Information Technology',
  MIT: 'Master in Information Technology',
};

/** Everything a reply may draw on, gathered fresh for each message. */
export type ChatContext = {
  program: Program;
  /** The linked proposal's current sections, when the chat belongs to one. */
  paper: ConceptPaper | null;
  latestEvaluation: StoredEvaluation | null;
  similarTitles: SimilarTitle[];
  relatedResearch: RelatedResearch[];
};

/** Longest paper text sent with each message (~3,000 tokens), leaving room for the history and the reply. */
const MAX_PAPER_CHARS = 12_000;
/** Most recent messages sent as history, and their total length limit. */
export const HISTORY_MESSAGES = 10;
const MAX_HISTORY_CHARS = 8_000;
/** Longest abstract of a related past study (~150 tokens each), so three of them don't crowd out the paper. */
const MAX_ABSTRACT_CHARS = 600;

function describeContext(c: ChatContext): string {
  const parts: string[] = [];
  if (c.paper) {
    // ponytail: characters stand in for tokens (~4 per token); count real tokens if papers start getting cut off.
    const text = SECTIONS.map((s) => `## ${s.label}\n${c.paper![s.key].trim() || '(not written yet)'}`).join('\n\n');
    parts.push(`The student's concept paper so far:\n${text.length > MAX_PAPER_CHARS ? `${text.slice(0, MAX_PAPER_CHARS)}\n[... rest of the paper not shown]` : text}`);
  } else {
    parts.push('The student has not written a concept paper yet; they are brainstorming from an idea.');
  }
  if (c.latestEvaluation) {
    const e = c.latestEvaluation;
    parts.push(`ESPA's latest automated evaluation of this paper (an estimate, not the panel's decision): ${e.finalScore}/100, ${e.verdict}. Weaknesses it found:\n${e.weaknesses.map((w) => `- (${w.severity}) ${w.point}`).join('\n')}`);
  }
  if (c.similarTitles.length > 0) {
    parts.push(`Existing titles similar to the student's (possible duplicates):\n${c.similarTitles.map((t) => `- "${t.title}" (past CCS research${t.year ? `, ${t.year}` : ''}, ${t.similarityPercent}% similar)`).join('\n')}`);
  }
  if (c.relatedResearch.length > 0) {
    const shorten = (text: string) => (text.length > MAX_ABSTRACT_CHARS ? `${text.slice(0, MAX_ABSTRACT_CHARS)}…` : text);
    parts.push(`Related past CCS research:\n${c.relatedResearch.map((r) => `- "${r.title}"${r.year ? ` (${r.year})` : ''}${r.abstract ? `: ${shorten(r.abstract)}` : ''}`).join('\n')}`);
  }
  return parts.join('\n\n');
}

/** The instructions placed before the conversation (prompts/chat.md): the persona's role and focus, the shared rules, then the context. */
export function buildSystemPrompt(persona: PersonaId, context: ChatContext): string {
  const p = PERSONAS.find((x) => x.id === persona)!;
  return fillPrompt('chat', {
    persona: p.label[context.program],
    role: p.role.toLowerCase(),
    program_name: PROGRAM_NAME[context.program],
    focus: promptSection('focus', `${persona} ${context.program}`),
    context: describeContext(context),
  });
}

/** The most recent messages that fit the history limits, oldest first. */
export function trimHistory(messages: StoredChatMessage[]): StoredChatMessage[] {
  const kept: StoredChatMessage[] = [];
  let chars = 0;
  for (const m of messages.slice(-HISTORY_MESSAGES).reverse()) {
    chars += m.content.length;
    if (chars > MAX_HISTORY_CHARS && kept.length > 0) break;
    kept.unshift(m);
  }
  return kept;
}

/** The full conversation sent to the model: the system prompt, then the trimmed history (which ends with the new message). */
export function buildChatMessages(persona: PersonaId, context: ChatContext, history: StoredChatMessage[]): ChatMessage[] {
  return [
    { role: 'system', content: buildSystemPrompt(persona, context) },
    ...trimHistory(history).map((m) => ({ role: m.role, content: m.content })),
  ];
}
