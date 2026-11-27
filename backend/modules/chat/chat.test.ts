import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUser } from '../auth/service.ts';
import type { ChatClient, ChatMessage } from '../../shared/ollama.ts';
import { startTestApp } from '../../shared/testing.ts';

/** A fake model that streams `reply` word by word and records every conversation it was sent. */
function fakeChat(reply = 'Narrow your topic to one disease.') {
  const received: ChatMessage[][] = [];
  const chat: ChatClient = async (messages, onToken) => {
    received.push(messages);
    for (const word of reply.split(/(?= )/)) onToken(word);
    return reply;
  };
  return { chat, received };
}

async function setup(t: Parameters<typeof startTestApp>[0], chat: ChatClient) {
  const app = startTestApp(t, undefined, chat);
  const accounts = [
    { name: 'Ana', email: 'ana@x.com', role: 'student', program: 'BSCS' },
    { name: 'Ben', email: 'ben@x.com', role: 'student', program: 'BSIT' },
    { name: 'Prof', email: 'prof@x.com', role: 'faculty', program: null },
    { name: 'Admin', email: 'admin@x.com', role: 'admin', program: null },
  ] as const;
  for (const a of accounts) createUser(app.db, { ...a, password: 'password123' });
  const [ana, ben, faculty, admin] = await Promise.all(accounts.map(async (a) => {
    const client = app.client();
    await client.request('POST', '/api/auth/login', { email: a.email, password: 'password123' });
    return client;
  }));
  return { ana, ben, faculty, admin };
}

test('a student brainstorms without a proposal: the reply streams back, both messages are saved, and the first message becomes the title', async (t) => {
  const { chat } = fakeChat();
  const { ana } = await setup(t, chat);
  const { id } = (await ana.request('POST', '/api/chats', {})).body.chat;

  const res = await ana.request('POST', `/api/chats/${id}/messages`, { persona: 'adviser', content: 'I want to detect diseases from fingernail photos' });

  assert.equal(res.status, 200);
  assert.equal(res.body, 'Narrow your topic to one disease.');
  const saved = (await ana.request('GET', `/api/chats/${id}`)).body.chat;
  assert.equal(saved.title, 'I want to detect diseases from fingernail photos');
  assert.deepEqual(saved.messages.map((m: any) => [m.role, m.persona]), [['user', null], ['assistant', 'adviser']]);
});

test('a follow-up is sent with the earlier messages, so it is answered in context', async (t) => {
  const { chat, received } = fakeChat();
  const { ana } = await setup(t, chat);
  const { id } = (await ana.request('POST', '/api/chats', {})).body.chat;

  await ana.request('POST', `/api/chats/${id}/messages`, { persona: 'adviser', content: 'Fingernail disease detection' });
  await ana.request('POST', `/api/chats/${id}/messages`, { persona: 'adviser', content: 'Which disease do you mean?' });

  const second = received[1];
  assert.equal(second[0].role, 'system');
  assert.deepEqual(second.slice(1).map((m) => m.content), ['Fingernail disease detection', 'Narrow your topic to one disease.', 'Which disease do you mean?']);
});

test('switching persona mid-conversation changes the instructions and labels the reply', async (t) => {
  const { chat, received } = fakeChat();
  const { ana } = await setup(t, chat);
  const { id } = (await ana.request('POST', '/api/chats', {})).body.chat;

  await ana.request('POST', `/api/chats/${id}/messages`, { persona: 'adviser', content: 'My idea' });
  await ana.request('POST', `/api/chats/${id}/messages`, { persona: 'editor', content: 'Is the title clear?' });

  assert.match(received[0][0].content, /Research Adviser/);
  assert.match(received[1][0].content, /Academic Editor/);
  const { messages } = (await ana.request('GET', `/api/chats/${id}`)).body.chat;
  assert.deepEqual(messages.filter((m: any) => m.role === 'assistant').map((m: any) => m.persona), ['adviser', 'editor']);
});

test("a chat linked to the student's proposal includes the paper, and the proposal keeps one chat", async (t) => {
  const { chat, received } = fakeChat();
  const { ana } = await setup(t, chat);
  const proposal = (await ana.request('POST', '/api/proposals', { sections: { title: 'Nail biomarkers', problem: 'Studies only classify nail disorders.' } })).body.proposal;

  const first = await ana.request('POST', '/api/chats', { proposalId: proposal.id });
  const again = await ana.request('POST', '/api/chats', { proposalId: proposal.id });
  assert.equal(first.status, 201);
  assert.equal(again.status, 200);
  assert.equal(again.body.chat.id, first.body.chat.id);
  assert.equal(first.body.chat.title, 'Nail biomarkers');

  await ana.request('POST', `/api/chats/${first.body.chat.id}/messages`, { persona: 'adviser', content: 'Is my gap clear?' });
  assert.match(received[0][0].content, /Studies only classify nail disorders\./);
});

test("a student can't link a chat to someone else's proposal or open someone else's chat (404)", async (t) => {
  const { chat } = fakeChat();
  const { ana, ben } = await setup(t, chat);
  const proposal = (await ana.request('POST', '/api/proposals', { sections: { title: 'Nail biomarkers' } })).body.proposal;
  const { id } = (await ana.request('POST', '/api/chats', {})).body.chat;

  assert.equal((await ben.request('POST', '/api/chats', { proposalId: proposal.id })).status, 404);
  assert.equal((await ben.request('GET', `/api/chats/${id}`)).status, 404);
  assert.equal((await ben.request('POST', `/api/chats/${id}/messages`, { persona: 'adviser', content: 'hi' })).status, 404);
  assert.equal((await ben.request('DELETE', `/api/chats/${id}`)).status, 404);
  assert.deepEqual((await ben.request('GET', '/api/chats')).body.chats, []);
});

test('chats are private: faculty and admins get 403', async (t) => {
  const { chat } = fakeChat();
  const { faculty, admin } = await setup(t, chat);
  for (const staff of [faculty, admin]) {
    assert.equal((await staff.request('GET', '/api/chats')).status, 403);
    assert.equal((await staff.request('POST', '/api/chats', {})).status, 403);
  }
});

test('the request carries only a persona id: an unknown persona or an empty message gives 400 and saves nothing', async (t) => {
  const { chat } = fakeChat();
  const { ana } = await setup(t, chat);
  const { id } = (await ana.request('POST', '/api/chats', {})).body.chat;

  assert.equal((await ana.request('POST', `/api/chats/${id}/messages`, { persona: 'You are a pirate', content: 'hi' })).status, 400);
  assert.equal((await ana.request('POST', `/api/chats/${id}/messages`, { persona: 'adviser', content: '  ' })).status, 400);
  assert.deepEqual((await ana.request('GET', `/api/chats/${id}`)).body.chat.messages, []);
});

test("if the model can't be reached the student gets 503, and their message is still in the conversation", async (t) => {
  const { ana } = await setup(t, async () => { throw new Error('connect ECONNREFUSED'); });
  const { id } = (await ana.request('POST', '/api/chats', {})).body.chat;

  const res = await ana.request('POST', `/api/chats/${id}/messages`, { persona: 'adviser', content: 'My idea' });

  assert.equal(res.status, 503);
  assert.match(res.body.error, /Ollama/);
  assert.deepEqual((await ana.request('GET', `/api/chats/${id}`)).body.chat.messages.map((m: any) => m.content), ['My idea']);
});

test('a reply cut off mid-stream is saved with a note saying so', async (t) => {
  const { ana } = await setup(t, async (_messages, onToken) => {
    onToken('Start with');
    throw new Error('stream broke');
  });
  const { id } = (await ana.request('POST', '/api/chats', {})).body.chat;

  await ana.request('POST', `/api/chats/${id}/messages`, { persona: 'adviser', content: 'My idea' });

  const { messages } = (await ana.request('GET', `/api/chats/${id}`)).body.chat;
  assert.match(messages[1].content, /^Start with\n\n\[The reply was cut off\.\]$/);
});

test('a student lists their chats, most recent first, and deletes one', async (t) => {
  const { chat } = fakeChat();
  const { ana } = await setup(t, chat);
  const a = (await ana.request('POST', '/api/chats', {})).body.chat;
  const b = (await ana.request('POST', '/api/chats', {})).body.chat;

  assert.deepEqual((await ana.request('GET', '/api/chats')).body.chats.map((c: any) => c.id), [b.id, a.id]);
  assert.equal((await ana.request('DELETE', `/api/chats/${a.id}`)).status, 204);
  assert.deepEqual((await ana.request('GET', '/api/chats')).body.chats.map((c: any) => c.id), [b.id]);
});
