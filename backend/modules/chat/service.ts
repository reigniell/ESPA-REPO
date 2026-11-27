import type { Database } from '../../db.ts';
import { HttpError } from '../../shared/http.ts';
import type { ChatClient } from '../../shared/ollama.ts';
import type { User } from '../auth/types.ts';
import { getProposal, listEvaluations } from '../proposals/service.ts';
import { findRelatedResearch, findSimilarTitles } from '../similarity/service.ts';
import { buildChatMessages, type ChatContext } from './prompt.ts';
import { PERSONAS, type Chat, type ChatSummary, type PersonaId, type StoredChatMessage } from './types.ts';

/** Longest message a student can send. */
export const MAX_MESSAGE_LENGTH = 4_000;
const NEW_CHAT_TITLE = 'New brainstorm';
const TITLE_LENGTH = 60;
/** Knowledge Base entries given as related work in each reply's context. */
const RELATED_RESEARCH_LIMIT = 3;

type ChatRow = { id: number; student_id: number; proposal_id: number | null; title: string; created_at: string; updated_at: string };
type MessageRow = { id: number; role: 'user' | 'assistant'; persona: PersonaId | null; content: string; created_at: string };

const toSummary = (r: ChatRow): ChatSummary => ({ id: r.id, proposalId: r.proposal_id, title: r.title, createdAt: r.created_at, updatedAt: r.updated_at });
const toMessage = (r: MessageRow): StoredChatMessage => ({ id: r.id, role: r.role, persona: r.persona, content: r.content, createdAt: r.created_at });

/** Checks that a persona id is one of the three. */
export function isPersona(value: unknown): value is PersonaId {
  return PERSONAS.some((p) => p.id === value);
}

function getChatRow(db: Database, student: User, id: number): ChatRow {
  const row = db.prepare('SELECT * FROM chats WHERE id = ?').get(id) as ChatRow | undefined;
  // 404 rather than 403 for someone else's chat, so ids don't leak.
  if (!row || row.student_id !== student.id) throw new HttpError(404, 'Chat not found');
  return row;
}

/**
 * Starts a chat. With a `proposalId` (the student's own), returns that proposal's chat if it already has one,
 * so each proposal has a single conversation; without one, always starts a new free brainstorm.
 */
export function createChat(db: Database, student: User, proposalId: number | null): { chat: ChatSummary; created: boolean } {
  if (proposalId !== null) {
    const proposal = getProposal(db, student, proposalId);
    const existing = db.prepare('SELECT * FROM chats WHERE proposal_id = ?').get(proposalId) as ChatRow | undefined;
    if (existing) return { chat: toSummary(existing), created: false };
    const row = db.prepare('INSERT INTO chats (student_id, proposal_id, title) VALUES (?, ?, ?) RETURNING *').get(student.id, proposalId, proposal.title) as ChatRow;
    return { chat: toSummary(row), created: true };
  }
  const row = db.prepare('INSERT INTO chats (student_id, title) VALUES (?, ?) RETURNING *').get(student.id, NEW_CHAT_TITLE) as ChatRow;
  return { chat: toSummary(row), created: true };
}

/** A student's chats, most recently active first. */
export function listChats(db: Database, student: User): ChatSummary[] {
  const rows = db.prepare('SELECT * FROM chats WHERE student_id = ? ORDER BY updated_at DESC, id DESC').all(student.id) as ChatRow[];
  return rows.map(toSummary);
}

/** One of the student's chats with its messages, oldest first. */
export function getChat(db: Database, student: User, id: number): Chat {
  const row = getChatRow(db, student, id);
  const messages = db.prepare('SELECT * FROM chat_messages WHERE chat_id = ? ORDER BY id').all(id) as MessageRow[];
  return { ...toSummary(row), messages: messages.map(toMessage) };
}

/** Deletes one of the student's chats and its messages. */
export function deleteChat(db: Database, student: User, id: number): void {
  getChatRow(db, student, id);
  db.prepare('DELETE FROM chats WHERE id = ?').run(id);
}

function addMessage(db: Database, chatId: number, role: 'user' | 'assistant', persona: PersonaId | null, content: string): void {
  db.prepare('INSERT INTO chat_messages (chat_id, role, persona, content) VALUES (?, ?, ?, ?)').run(chatId, role, persona, content);
  db.prepare('UPDATE chats SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(chatId);
}

/** Gathers what the reply may draw on: the linked paper and its latest evaluation, and past research similar to the topic. */
function gatherContext(db: Database, student: User, chat: ChatRow, firstMessage: string): ChatContext {
  const proposal = chat.proposal_id !== null ? getProposal(db, student, chat.proposal_id) : null;
  // Without a paper, the student's first message is the best description of the topic.
  const topic = proposal?.sections.title.trim() || firstMessage;
  const s = proposal?.sections;
  const about = s ? [s.title, s.topic, s.technical_description, s.problem, s.objectives].join(' ') : firstMessage;
  return {
    program: student.program!,
    paper: proposal?.sections ?? null,
    latestEvaluation: proposal ? listEvaluations(db, student, proposal.id)[0] ?? null : null,
    similarTitles: findSimilarTitles(db, topic),
    relatedResearch: findRelatedResearch(db, about, RELATED_RESEARCH_LIMIT),
  };
}

/**
 * Saves the student's message, asks `persona` for a reply (streamed through `onToken`), and saves the reply.
 * The student's message is saved before the model is called, so it survives a failure; the reply is saved
 * even if nobody is listening any more. Throws 503 if the model can't be reached.
 */
export async function sendMessage(
  db: Database,
  chatClient: ChatClient,
  student: User,
  chatId: number,
  persona: PersonaId,
  content: string,
  onToken: (token: string) => void,
): Promise<StoredChatMessage> {
  const chat = getChatRow(db, student, chatId);
  const isFirst = !db.prepare('SELECT 1 FROM chat_messages WHERE chat_id = ?').get(chatId);
  addMessage(db, chatId, 'user', null, content);
  if (isFirst && chat.proposal_id === null) {
    const title = content.length > TITLE_LENGTH ? `${content.slice(0, TITLE_LENGTH).trimEnd()}…` : content;
    db.prepare('UPDATE chats SET title = ? WHERE id = ?').run(title, chatId);
  }

  const { messages } = getChat(db, student, chatId);
  const firstMessage = messages.find((m) => m.role === 'user')!.content;
  const conversation = buildChatMessages(persona, gatherContext(db, student, chat, firstMessage), messages);

  let reply = '';
  try {
    reply = await chatClient(conversation, (token) => {
      reply += token;
      onToken(token);
    });
  } catch (e) {
    if (reply === '') throw new HttpError(503, 'The AI is not available right now. Check that Ollama is running, then try again.');
    reply += '\n\n[The reply was cut off.]';
    onToken('\n\n[The reply was cut off.]');
  }
  addMessage(db, chatId, 'assistant', persona, reply.trim());
  return getChat(db, student, chatId).messages.at(-1)!;
}
