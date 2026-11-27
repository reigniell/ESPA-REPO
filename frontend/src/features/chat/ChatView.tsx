import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Send } from 'lucide-react';
import type { Program } from '../../../../backend/modules/auth/types.ts';
import { PERSONAS, type PersonaId, type StoredChatMessage } from '../../../../backend/modules/chat/types.ts';
import { getChat, openChat, sendMessage } from '../../api/chat.ts';
import { Button } from '../../components/ui/Button.tsx';
import { cx } from '../../components/ui/classes.ts';
import { ErrorMessage } from '../../components/ui/ErrorMessage.tsx';
import { formatDuration, Spinner } from '../../components/ui/Spinner.tsx';
import { PersonaPicker } from './PersonaPicker.tsx';
import { plainText, splitCodeBlocks } from './text.ts';

/** `seconds`: how long a reply took to arrive. */
type Shown = Pick<StoredChatMessage, 'role' | 'persona' | 'content'> & { seconds?: number };

const time = (timestamp: string) => new Date(`${timestamp.replace(' ', 'T')}Z`).getTime();

/** Stored replies get their answer time from timestamps: the question is saved when sent, the reply when it finishes. */
function withSeconds(messages: StoredChatMessage[]): Shown[] {
  return messages.map((m, i) => {
    const asked = messages[i - 1];
    return m.role === 'assistant' && asked?.role === 'user' ? { ...m, seconds: Math.round((time(m.createdAt) - time(asked.createdAt)) / 1000) } : m;
  });
}

/** Prose with `inline code` shown as code. Model replies also lose the Markdown markers it adds. */
function Prose({ text, fromModel }: { text: string; fromModel: boolean }) {
  return (
    <p className="whitespace-pre-wrap">
      {(fromModel ? plainText(text) : text).split(/`([^`\n]+)`/).map((part, i) =>
        i % 2 ? <code key={i} className="bg-black/10 px-1 font-mono text-[0.9em]">{part}</code> : part)}
    </p>
  );
}

/** A message's text, with ``` fenced code blocks rendered as code. */
function MessageBody({ content, fromModel }: { content: string; fromModel: boolean }) {
  return (
    <div className="min-w-0 space-y-3 text-sm leading-relaxed">
      {splitCodeBlocks(content).map((segment, i) => segment.code ? (
        <figure key={i} className="overflow-hidden border border-gray-700 bg-gray-900 text-gray-100">
          {segment.language && <figcaption className="border-b border-gray-700 px-3 py-1 text-xs uppercase tracking-wider text-gray-400">{segment.language}</figcaption>}
          <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed"><code>{segment.text}</code></pre>
        </figure>
      ) : <Prose key={i} text={segment.text} fromModel={fromModel} />)}
    </div>
  );
}

function Message({ message, program }: { message: Shown; program: Program }) {
  const mine = message.role === 'user';
  const persona = PERSONAS.find((p) => p.id === message.persona);
  return (
    <li className={cx('flex', mine && 'justify-end')}>
      <div className={cx('min-w-0 max-w-[85%] border p-4', mine ? 'border-brand bg-brand text-white' : 'border-gray-200 bg-white text-gray-800')}>
        {persona && <p className="mb-1 text-xs font-bold uppercase tracking-widest text-brand">AI · {persona.label[program]}</p>}
        <MessageBody content={message.content} fromModel={!mine} />
        {message.seconds !== undefined && <p className="mt-2 text-xs text-gray-400">Took {formatDuration(message.seconds)}</p>}
      </div>
    </li>
  );
}

/**
 * One conversation: its messages, the persona picker and the message box. Render it with `key={chatId}`.
 * Without a `chatId` it's a new brainstorm: the chat is created with the first message, and `onCreated` is called
 * once that first reply has finished (the server has saved it by then, so the opened chat shows it).
 */
export function ChatView({ chatId, program, onCreated, onSent }: {
  chatId?: number;
  program: Program;
  onCreated: (id: number) => void;
  onSent: () => void;
}) {
  const [messages, setMessages] = useState<Shown[] | null>(chatId ? null : []);
  const [proposalLinked, setProposalLinked] = useState(false);
  const [persona, setPersona] = useState<PersonaId>('adviser');
  const [draft, setDraft] = useState('');
  const [reply, setReply] = useState<Shown | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  // Follow new text only while the student is at the bottom, so they can scroll up during a reply.
  const following = useRef(true);

  useEffect(() => {
    if (!chatId) return;
    getChat(chatId).then((chat) => {
      setMessages(withSeconds(chat.messages));
      setProposalLinked(chat.proposalId !== null);
    }, (e: Error) => setError(e.message));
  }, [chatId]);

  useEffect(() => {
    const el = scroller.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [messages, reply]);

  function trackScroll() {
    const el = scroller.current!;
    following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const content = draft.trim();
    if (!content || reply || !messages) return;
    setError(null);
    setDraft('');
    following.current = true;
    setMessages([...messages, { role: 'user', persona: null, content }]);
    setReply({ role: 'assistant', persona, content: '' });
    let full = '';
    let id = chatId;
    const started = Date.now();
    try {
      id ??= (await openChat()).id;
      await sendMessage(id, persona, content, (token) => {
        full += token;
        setReply({ role: 'assistant', persona, content: full });
      });
      setMessages((m) => [...m!, { role: 'assistant', persona, content: full.trim(), seconds: Math.round((Date.now() - started) / 1000) }]);
    } catch (err) {
      // The server keeps the student's message even when the reply fails.
      setError((err as Error).message);
    } finally {
      setReply(null);
      onSent();
      if (!chatId && id) onCreated(id);
    }
  }

  function sendOnEnter(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div className="flex h-[75vh] min-h-[28rem] flex-col border border-gray-200 bg-surface">
      {proposalLinked && <p className="border-b border-gray-200 bg-white px-4 py-2 text-xs text-gray-600">This chat reads your concept paper and its latest ESPA evaluation.</p>}
      <div ref={scroller} onScroll={trackScroll} className="min-h-0 flex-1 overflow-y-auto p-4">
        {!messages && !error && <Spinner />}
        {messages?.length === 0 && !reply && (
          <div className="mx-auto max-w-lg py-12 text-center text-sm text-gray-500">
            <p className="font-bold uppercase tracking-widest text-brand">Brainstorm your title proposal with AI</p>
            <p className="mt-2">You are chatting with an AI, not a real adviser or panelist. Start with an idea or a rough title, and pick the role the AI plays: the Research Adviser for direction, the technical expert for feasibility, the Academic Editor for wording. You can switch at any time.</p>
          </div>
        )}
        <ul className="space-y-4">
          {messages?.map((m, i) => <Message key={i} message={m} program={program} />)}
          {reply && (reply.content
            ? <Message message={reply} program={program} />
            : <li><Spinner timed label="Thinking… a reply can take up to a minute on this computer." /></li>)}
        </ul>
      </div>
      <form onSubmit={send} className="space-y-3 border-t border-gray-200 bg-white p-4">
        <ErrorMessage message={error} />
        <PersonaPicker program={program} value={persona} onChange={setPersona} disabled={!!reply} />
        <p className="text-xs text-gray-500">Replies come from an AI model and can be wrong. Check any study, dataset, tool or statistic it names before you use it.</p>
        <div className="flex items-end gap-3">
          <label htmlFor="chat-message" className="sr-only">Message</label>
          <textarea
            id="chat-message"
            rows={2}
            value={draft}
            maxLength={4000}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={sendOnEnter}
            placeholder="Ask about your idea, title, gap or method… (Enter to send, Shift+Enter for a new line)"
            className="min-w-0 flex-1 resize-y border border-gray-300 p-3 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand"
          />
          <Button type="submit" size="icon" disabled={!draft.trim() || !!reply || !messages} aria-label="Send"><Send size={16} aria-hidden /></Button>
        </div>
      </form>
    </div>
  );
}
