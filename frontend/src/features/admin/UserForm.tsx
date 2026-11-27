import { useState, type FormEvent } from 'react';
import { PROGRAMS, ROLES, type Program, type Role, type User } from '../../../../backend/modules/auth/types.ts';
import { createUser, updateUser, type AccountInput } from '../../api/admin.ts';
import { Button } from '../../components/ui/Button.tsx';
import { ErrorMessage } from '../../components/ui/ErrorMessage.tsx';
import { SelectField, TextField } from '../../components/ui/Field.tsx';
import { Panel } from '../../components/ui/Panel.tsx';

const EMPTY: AccountInput = { name: '', email: '', role: 'faculty', program: null, password: '' };

/** Creates an account, or edits `user` when given. */
export function UserForm({ user, onSaved, onCancel }: { user?: User; onSaved: () => void; onCancel: () => void }) {
  const [form, setForm] = useState<AccountInput>(user ? { ...user, password: '' } : EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (changes: Partial<AccountInput>) => setForm((f) => ({ ...f, ...changes }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await (user ? updateUser(user.id, form) : createUser(form));
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel>
      <form onSubmit={submit}>
        <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-brand">{user ? `Edit ${user.name}` : 'New account'}</h2>
        <TextField label="Name" required value={form.name} onChange={(e) => set({ name: e.target.value })} />
        <TextField label="Email" type="email" required value={form.email} onChange={(e) => set({ email: e.target.value })} />
        <SelectField label="Role" options={ROLES} required value={form.role} onChange={(e) => set({ role: e.target.value as Role })} />
        {form.role === 'student' && (
          <SelectField label="Program" options={PROGRAMS} required value={form.program ?? ''} onChange={(e) => set({ program: (e.target.value || null) as Program | null })} />
        )}
        <TextField
          label={user ? 'New password' : 'Password'}
          type="password"
          autoComplete="new-password"
          required={!user}
          minLength={8}
          value={form.password}
          onChange={(e) => set({ password: e.target.value })}
          hint={user ? 'Leave empty to keep the current password. A new one logs the user out.' : 'At least 8 characters. Give it to the user in person.'}
        />
        <ErrorMessage message={error} />
        <div className="mt-2 flex gap-3">
          <Button type="submit" disabled={saving} className="flex-1">{saving ? 'Saving…' : user ? 'Save changes' : 'Create account'}</Button>
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Panel>
  );
}
