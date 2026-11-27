import { ChevronLeft, MessageSquarePlus, Trash2 } from 'lucide-react';
import { deleteChat, listChats } from '../api/chat.ts';
import { useLoad } from '../api/useLoad.ts';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { Button } from '../components/ui/Button.tsx';
import { cx } from '../components/ui/classes.ts';
import { useConfirm } from '../components/ui/ConfirmDialog.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { useAuth } from '../features/auth/AuthProvider.tsx';
import { ChatView } from '../features/chat/ChatView.tsx';
import { formatDate } from '../features/proposals/text.ts';
import { navigate } from '../router.tsx';

/** A student's brainstorming chats with the three personas: the list on the left, the open chat on the right. */
export function Brainstorm({ id }: { id?: number }) {
  const { user } = useAuth();
  const { data: chats, error, reload } = useLoad(listChats);
  const { confirm, dialog } = useConfirm();

  async function remove(chatId: number, title: string) {
    if (!(await confirm({ title: 'Delete this chat?', message: `"${title}" and all its messages will be deleted. This can't be undone.`, confirmLabel: 'Delete chat' }))) return;
    await deleteChat(chatId);
    if (chatId === id) navigate('/student/chat', { replace: true });
    reload();
  }

  return (
    <>
      <PageHeader
        title="Brainstorm with AI"
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/student')}><ChevronLeft size={16} aria-hidden /> Dashboard</Button>
            <Button onClick={() => navigate('/student/chat')}><MessageSquarePlus size={16} aria-hidden /> New brainstorm</Button>
          </>
        }
      />
      <ErrorMessage message={error} />
      {dialog}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Your chats">
          <ul className="space-y-2">
            {chats?.length === 0 && <li className="text-sm text-gray-500">No chats yet.</li>}
            {chats?.map((c) => (
              <li key={c.id} className={cx('group flex items-start border bg-white', c.id === id ? 'border-brand' : 'border-gray-200 hover:border-brand')}>
                <button type="button" onClick={() => navigate(`/student/chat/${c.id}`)} aria-current={c.id === id ? 'page' : undefined} className="min-w-0 flex-1 p-3 text-left">
                  <p className="truncate text-sm font-bold text-brand">{c.title}</p>
                  <p className="text-xs text-gray-500">{c.proposalId ? 'About your proposal · ' : ''}{formatDate(c.updatedAt)}</p>
                </button>
                <button type="button" onClick={() => remove(c.id, c.title)} aria-label={`Delete ${c.title}`} className="p-3 text-gray-300 hover:text-red-700">
                  <Trash2 size={16} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <ChatView
          key={id ?? 'new'}
          chatId={id}
          program={user!.program!}
          onCreated={(newId) => navigate(`/student/chat/${newId}`, { replace: true })}
          onSent={reload}
        />
      </div>
    </>
  );
}
