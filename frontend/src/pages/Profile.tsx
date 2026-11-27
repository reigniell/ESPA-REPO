import { useState, type FormEvent } from 'react';
import { changePassword } from '../api/auth.ts';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { Button } from '../components/ui/Button.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { TextField } from '../components/ui/Field.tsx';
import { Panel } from '../components/ui/Panel.tsx';
import { useAuth } from '../features/auth/AuthProvider.tsx';

const HEADING = 'mb-4 text-sm font-bold uppercase tracking-widest text-brand';

/** Any logged-in user changes their own name and password. Email, role and program are shown but only an admin can change them. */
export function Profile() {
  const { user } = useAuth();
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader title="My profile" subtitle={[user!.email, user!.role, user!.program].filter(Boolean).join(' · ')} />
      <NameForm />
      <PasswordForm />
      <p className="text-xs text-gray-500">To change your email or program, ask an admin.</p>
    </div>
  );
}

function NameForm() {
  const { user, rename } = useAuth();
  const [name, setName] = useState(user!.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      setName((await rename(name)).name);
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel>
      <form onSubmit={save}>
        <h2 className={HEADING}>Name</h2>
        <TextField label="Full name" required autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} />
        <ErrorMessage message={error} />
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving || name.trim() === user!.name}>{saving ? 'Saving…' : 'Save name'}</Button>
          {saved && <p role="status" className="text-sm text-gray-600">Name saved.</p>}
        </div>
      </form>
    </Panel>
  );
}

const NO_PASSWORDS = { current: '', next: '', again: '' };

function PasswordForm() {
  const [form, setForm] = useState(NO_PASSWORDS);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const set = (changes: Partial<typeof NO_PASSWORDS>) => { setForm((f) => ({ ...f, ...changes })); setSaved(false); };

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    // The server only gets one copy of the new password, so the match is checked here.
    if (form.next !== form.again) return setError("The new passwords don't match");
    setSaving(true);
    try {
      await changePassword(form.current, form.next);
      setForm(NO_PASSWORDS);
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel>
      <form onSubmit={save}>
        <h2 className={HEADING}>Password</h2>
        <TextField label="Current password" type="password" required autoComplete="current-password" value={form.current} onChange={(e) => set({ current: e.target.value })} />
        <TextField label="New password" type="password" required minLength={8} autoComplete="new-password" value={form.next} onChange={(e) => set({ next: e.target.value })} hint="At least 8 characters. Your other devices will be logged out." />
        <TextField label="New password again" type="password" required minLength={8} autoComplete="new-password" value={form.again} onChange={(e) => set({ again: e.target.value })} />
        <ErrorMessage message={error} />
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Change password'}</Button>
          {saved && <p role="status" className="text-sm text-gray-600">Password changed. Your other devices are logged out.</p>}
        </div>
      </form>
    </Panel>
  );
}
