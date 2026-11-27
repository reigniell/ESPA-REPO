import { useState, type FormEvent } from 'react';
import { PROGRAMS, type Program } from '../../../backend/modules/auth/types.ts';
import { AuthLayout } from '../components/layout/AuthLayout.tsx';
import { Button } from '../components/ui/Button.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { SelectField, TextField } from '../components/ui/Field.tsx';
import { useAuth } from '../features/auth/AuthProvider.tsx';
import { HOME_PATH } from '../features/auth/homePath.ts';
import { navigate } from '../router.tsx';

/** Student self-registration. Faculty and admin accounts are created by an admin. */
export function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', program: '' });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (field: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const user = await register({ ...form, program: form.program as Program });
      navigate(HOME_PATH[user.role], { replace: true });
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit} className="mx-auto w-full max-w-lg rounded-2xl bg-white p-10 shadow-2xl">
        <h2 className="text-3xl font-black uppercase tracking-tight text-brand">Create account</h2>
        <p className="mb-8 mt-2 text-sm text-gray-500">For students. Faculty accounts are created by the admin.</p>
        <ErrorMessage message={error} />
        <div className="mt-4">
          <TextField label="Full name" autoComplete="name" required value={form.name} onChange={update('name')} />
          <TextField label="Email address" type="email" autoComplete="email" required value={form.email} onChange={update('email')} />
          <TextField label="Password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters" value={form.password} onChange={update('password')} />
          <SelectField label="Program" required options={PROGRAMS} value={form.program} onChange={update('program')} />
        </div>
        <div className="mt-8 flex gap-4">
          <Button type="submit" disabled={submitting} size="lg" className="flex-1">
            {submitting ? 'Creating…' : 'Register'}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/')} size="lg" className="flex-1">
            Cancel
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
