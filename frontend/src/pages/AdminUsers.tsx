import { useState } from 'react';
import { ChevronLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import type { User } from '../../../backend/modules/auth/types.ts';
import { deleteUser, listUsers } from '../api/admin.ts';
import { useLoad } from '../api/useLoad.ts';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { Badge } from '../components/ui/Badge.tsx';
import { Button } from '../components/ui/Button.tsx';
import { useConfirm } from '../components/ui/ConfirmDialog.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { Panel } from '../components/ui/Panel.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { UserForm } from '../features/admin/UserForm.tsx';
import { useAuth } from '../features/auth/AuthProvider.tsx';
import { formatDate } from '../features/proposals/text.ts';
import { navigate } from '../router.tsx';

/** Admins list, create, edit and delete accounts. */
export function AdminUsers() {
  const { user: me } = useAuth();
  const { data: users, error, reload } = useLoad(listUsers);
  // null: no form open; 'new': create form; a user: edit form for them.
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { confirm, dialog } = useConfirm();

  async function remove(user: User) {
    const what = user.role === 'student' ? 'their proposals and evaluations' : user.role === 'faculty' ? 'their reviews' : 'nothing else';
    if (!(await confirm({ title: 'Delete this account?', message: `${user.name}'s account will be deleted. This also deletes ${what}, and can't be undone.`, confirmLabel: 'Delete account' }))) return;
    setDeleteError(null);
    try {
      await deleteUser(user.id);
      reload();
    } catch (e) {
      setDeleteError((e as Error).message);
    }
  }

  function saved() {
    setEditing(null);
    reload();
  }

  return (
    <>
      <PageHeader
        title="Users"
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/admin')}><ChevronLeft size={16} aria-hidden /> Overview</Button>
            <Button onClick={() => setEditing('new')}><Plus size={16} aria-hidden /> New account</Button>
          </>
        }
      />
      <ErrorMessage message={error ?? deleteError} />
      {dialog}
      {!users && !error && <Spinner />}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {users && (
          <Panel className="relative overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 text-xs uppercase tracking-wider text-brand">
                <tr>
                  <th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Role</th><th className="p-4">Created</th>
                  <th className="p-4"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-gray-100 last:border-0">
                    <td className="p-4 font-medium text-gray-900"><p className="max-w-xs">{u.name}</p></td>
                    <td className="p-4 text-gray-700"><p className="max-w-xs">{u.email}</p></td>
                    <td className="p-4"><Badge tone={u.role === 'student' ? 'neutral' : 'success'}>{u.program ? `${u.role} · ${u.program}` : u.role}</Badge></td>
                    <td className="p-4 text-gray-500">{formatDate(u.createdAt)}</td>
                    <td className="p-4">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Edit ${u.name}`} onClick={() => setEditing(u)}><Pencil size={16} aria-hidden /></Button>
                        {u.id !== me?.id && (
                          <Button variant="ghost" size="icon" aria-label={`Delete ${u.name}`} onClick={() => remove(u)}><Trash2 size={16} className="text-red-700" aria-hidden /></Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        )}
        {editing && (
          <aside>
            <UserForm key={editing === 'new' ? 'new' : editing.id} user={editing === 'new' ? undefined : editing} onSaved={saved} onCancel={() => setEditing(null)} />
          </aside>
        )}
      </div>
    </>
  );
}
