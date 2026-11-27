import type { Program } from '../auth/types.ts';

/** The three chat personas, mirroring the thesis roles in the Undergraduate Thesis course. */
export type PersonaId = 'adviser' | 'systems_expert' | 'editor';

/** What the student sees in the persona picker. The prompts themselves live only on the server (`prompts/chat.md`). */
export const PERSONAS: readonly { id: PersonaId; role: string; label: Record<Program, string>; blurb: string }[] = [
  {
    id: 'adviser',
    role: 'Thesis adviser',
    label: { BSCS: 'Research Adviser', BSIT: 'Research Adviser', MIT: 'Research Adviser' },
    blurb: 'Research direction: is the topic researchable, is the gap real, is it novel, is the title framed well, do the objectives line up.',
  },
  {
    id: 'systems_expert',
    role: 'Technical critic',
    label: { BSCS: 'ML/Systems Expert', BSIT: 'Systems Architect', MIT: 'Enterprise Systems Expert' },
    blurb: 'Feasibility: can the model or system be built in the time available, what data it needs, how it will be evaluated.',
  },
  {
    id: 'editor',
    role: 'English and format critic',
    label: { BSCS: 'Academic Editor', BSIT: 'Academic Editor', MIT: 'Academic Editor' },
    blurb: 'Writing: title wording, the LSPU format, SMART objectives, and whether the RRL is synthesized rather than listed.',
  },
];

/** A conversation as listed: no messages. */
export type ChatSummary = {
  id: number;
  /** The proposal this chat is about, or null for a free brainstorm. */
  proposalId: number | null;
  title: string;
  createdAt: string;
  updatedAt: string;
};

/** One message as stored. `persona` is set on replies, so a conversation shows who answered each one. */
export type StoredChatMessage = {
  id: number;
  role: 'user' | 'assistant';
  persona: PersonaId | null;
  content: string;
  createdAt: string;
};

/** A conversation with its messages, oldest first. */
export type Chat = ChatSummary & { messages: StoredChatMessage[] };
