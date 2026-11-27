import { useState, type FormEvent } from 'react';
import { ChevronLeft } from 'lucide-react';
import { AuthLayout } from '../components/layout/AuthLayout.tsx';
import { Button } from '../components/ui/Button.tsx';
import { ErrorMessage } from '../components/ui/ErrorMessage.tsx';
import { TextField } from '../components/ui/Field.tsx';
import { useAuth } from '../features/auth/AuthProvider.tsx';
import { HOME_PATH } from '../features/auth/homePath.ts';
import { Link, navigate } from '../router.tsx';

/** The login page. */
export function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const user = await login(email, password);
      navigate(HOME_PATH[user.role], { replace: true });
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <div className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-2">
        <div className="hidden space-y-8 text-white md:block">
          <div>
            <h1 className="mb-4 text-6xl font-black tracking-tighter"><Link to="/" className="hover:text-green-200">ESPA</Link></h1>
            <div className="h-1 w-16 bg-white" aria-hidden />
          </div>
          <p className="text-2xl font-bold uppercase tracking-wide">Expert System for Proposal Assessment</p>
          <p className="max-w-sm text-sm leading-relaxed text-gray-300">
            Submit your concept paper and get an AI evaluation, a verdict and feedback before your Title Proposal.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl bg-white p-10 shadow-2xl">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-3xl font-black uppercase tracking-tight text-brand">Welcome back</h2>
              <p className="mt-2 text-sm text-gray-500">Log in to your account to continue</p>
            </div>
            <Button variant="ghost" onClick={() => navigate('/')}>
              <ChevronLeft size={18} aria-hidden /> Back
            </Button>
          </div>
          <ErrorMessage message={error} />
          <div>
            <TextField label="Email address" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextField label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button type="submit" disabled={submitting} size="lg" className="w-full">
            {submitting ? 'Logging in…' : 'Log in'}
          </Button>
          <p className="text-center text-sm text-gray-500">
            No account yet?{' '}
            <button type="button" onClick={() => navigate('/register')} className="font-bold text-brand hover:underline">
              Create one
            </button>
          </p>
        </form>
      </div>
    </AuthLayout>
  );
}
