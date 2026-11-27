import type { Chat, ChatSummary, PersonaId } from '../../../backend/modules/chat/types.ts';
import { api, ApiError } from './client.ts';

/** The student's chats, most recently active first. */
export async function listChats(): Promise<ChatSummary[]> {
  return (await api<{ chats: ChatSummary[] }>('GET', '/chats')).chats;
}

/** Starts a free brainstorm, or opens the given proposal's chat (created the first time). */
export async function openChat(proposalId: number | null = null): Promise<ChatSummary> {
  return (await api<{ chat: ChatSummary }>('POST', '/chats', { proposalId })).chat;
}

/** One chat with its messages, oldest first. */
export async function getChat(id: number): Promise<Chat> {
  return (await api<{ chat: Chat }>('GET', `/chats/${id}`)).chat;
}

/** Deletes a chat and its messages. */
export async function deleteChat(id: number): Promise<void> {
  await api('DELETE', `/chats/${id}`);
}

/**
 * Sends a message and calls `onToken` with each piece of the reply as it arrives.
 * Resolves when the reply is complete (the server has saved it by then).
 */
export async function sendMessage(chatId: number, persona: PersonaId, content: string, onToken: (token: string) => void): Promise<void> {
  const res = await fetch(`/api/chats/${chatId}/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ persona, content }),
    credentials: 'same-origin',
  });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  for (let next = await reader.read(); !next.done; next = await reader.read()) onToken(next.value);
}
